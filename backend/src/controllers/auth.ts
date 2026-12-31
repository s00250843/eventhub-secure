import { Request, Response } from "express";
import { createHash } from "crypto";
import { userRepository } from "../repositories/UserRepository";
import { hashPassword, verifyPassword, burnTime } from "../security/passwords";
import { issueToken, revokeToken, TokenClaims } from "../security/tokens";
import { audit, logger } from "../logging/logger";

// Account lockout: 5 wrong passwords in a row locks that email for 15 minutes.
// Keyed by a hash of the email (whether or not the account exists), so it doesn't reveal which
// accounts are real. The per-IP rate limit in routes/auth.ts handles attacks across many emails.
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; lockedUntil: number }>();

const attemptKey = (email: string): string => createHash("sha256").update(email).digest("hex");

const isLocked = (key: string): boolean => (failures.get(key)?.lockedUntil ?? 0) > Date.now();

const recordFailure = (key: string): boolean => {
  const entry = failures.get(key) ?? { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILURES) {
    entry.count = 0;
    entry.lockedUntil = Date.now() + LOCK_MS;
  }
  failures.set(key, entry);
  return entry.lockedUntil > Date.now();
};

// Body already validated by loginSchema (two plain strings).
export const handleLogin = async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  const key = attemptKey(email);

  try {
    if (isLocked(key)) {
      audit("auth.login.locked", { ip: req.ip });
      res.status(429).json({ message: "Too many failed attempts. Try again later." });
      return;
    }

    const found = await userRepository.findForLogin(email);
    const valid = found ? await verifyPassword(found.hashedPassword, password) : (await burnTime(password), false);

    if (!found || !valid) {
      const nowLocked = recordFailure(key);
      audit("auth.login.failure", { ip: req.ip, lockedOut: nowLocked });
      // Same message whether the email or the password was wrong.
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    failures.delete(key);
    audit("auth.login.success", { userId: found.user._id, ip: req.ip });
    res.status(201).json({
      accessToken: issueToken(found.user._id, found.user.role),
      // Display details go in the response body, not inside the token.
      user: { userId: found.user._id, name: found.user.name, role: found.user.role },
    });
  } catch (error) {
    logger.error({ err: error }, "login failed");
    res.status(500).json({ message: "Login failed" });
  } finally {
    delete req.body.password;
  }
};

// Body already validated by registerUserSchema.
export const handleRegister = async (req: Request, res: Response) => {
  const { name, email, dob, password } = req.body;
  // Same reply whether or not the email is already registered, so signup can't be used to find
  // out who has an account.
  const reply = () => res.status(201).json({ message: "If those details are valid, your account is ready. Please log in." });

  try {
    if (await userRepository.emailTaken(email)) {
      audit("auth.register", { result: "duplicate", ip: req.ip });
      reply();
      return;
    }

    const userId = await userRepository.create({
      name,
      dob,
      email,
      role: "attendee", // public sign-up can never choose a role
      hashedPassword: await hashPassword(password),
    });
    audit("auth.register", { result: "created", userId, ip: req.ip });
    reply();
  } catch (error) {
    logger.error({ err: error }, "register failed");
    res.status(500).json({ message: "Failed to create account" });
  } finally {
    delete req.body.password;
  }
};

// Revokes the current token so it can't be reused after logout.
export const handleLogout = (_req: Request, res: Response) => {
  const claims = res.locals.payload as TokenClaims;
  revokeToken(claims);
  audit("auth.logout", { userId: claims.userId });
  res.status(204).send();
};

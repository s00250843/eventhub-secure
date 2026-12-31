import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../security/tokens";
import { eventRepository } from "../repositories/EventRepository";
import { audit } from "../logging/logger";

const getParamValue = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) {
    return value[0] || "";
  }
  return value || "";
};

// Records every refused request, so repeated probing shows up in the audit log.
const deny = (req: Request, res: Response, status: 401 | 403, reason: string): void => {
  audit("access.denied", {
    reason,
    method: req.method,
    path: req.originalUrl,
    userId: res.locals.payload?.userId,
    ip: req.ip,
  });
  res.status(status).send();
};

// The old `authenticateKey` middleware was removed: it let through any non-empty API key and was
// never used. Dead security code is a trap for whoever reuses it later.

// Checks the Bearer token: RS256 signature, issuer, audience, expiry and revocation.
export const validJWTProvided = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers?.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;
  if (!token) {
    deny(req, res, 401, "missing token");
    return;
  }

  try {
    res.locals.payload = verifyToken(token);
    next();
  } catch {
    deny(req, res, 401, "invalid token");
  }
};

// Allows only organisers and admins (expects validJWTProvided to run first).
export const requireOrganiserOrAdmin = (req: Request, res: Response, next: NextFunction) => {
  const role = res.locals.payload?.role;
  if (role === "organiser" || role === "admin") {
    next();
    return;
  }
  deny(req, res, 403, "organiser or admin required");
};

// Allows only admins.
export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (res.locals.payload?.role === "admin") {
    next();
    return;
  }
  deny(req, res, 403, "admin required");
};

// Allows a user to act on their own record (`:id` matches the token's userId), or any admin.
export const requireSelfOrAdmin = (req: Request, res: Response, next: NextFunction) => {
  const role = res.locals.payload?.role;
  const userId = res.locals.payload?.userId;
  if (role === "admin" || (typeof userId === "string" && userId === getParamValue(req.params.id))) {
    next();
    return;
  }
  deny(req, res, 403, "not owner");
};

// Allows the organiser who created the event, or any admin. Works for /:id and /:eventId routes,
// so the participant routes are now owner-checked too.
export const requireEventOwnerOrAdmin = async (req: Request, res: Response, next: NextFunction) => {
  const role = res.locals.payload?.role;
  if (role === "admin") {
    next();
    return;
  }
  if (role !== "organiser") {
    deny(req, res, 403, "organiser or admin required");
    return;
  }

  try {
    const eventId = getParamValue(req.params.id || req.params.eventId);
    const event = await eventRepository.findById(eventId);
    if (!event) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    if (event.createdBy?.toString() === res.locals.payload?.userId) {
      next();
      return;
    }
    deny(req, res, 403, "not event owner");
  } catch (error) {
    next(error);
  }
};

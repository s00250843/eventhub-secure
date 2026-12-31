import { Request, Response } from "express";
import { userRepository, UserChanges } from "../repositories/UserRepository";
import { hashPassword } from "../security/passwords";
import { audit, logger } from "../logging/logger";

// Every handler here runs after the checks in routes/user.ts (login, role/ownership, validation).
// Errors return a generic message; details go only to the server log.

const param = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] || "" : value || "");

const fail = (res: Response, error: unknown, action: string) => {
  logger.error({ err: error }, `${action} failed`);
  res.status(500).json({ error: "Internal server error" });
};

export const getUsers = async (_req: Request, res: Response) => {
  try {
    res.status(200).json(await userRepository.list(res.locals.query?.search));
  } catch (error) {
    fail(res, error, "getUsers");
  }
};

export const getUserById = async (req: Request, res: Response) => {
  try {
    const user = await userRepository.findById(param(req.params.id));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.status(200).json(user);
  } catch (error) {
    fail(res, error, "getUserById");
  }
};

// Admin only.
export const createUser = async (req: Request, res: Response) => {
  const { name, dob, role, email, password } = req.body;
  try {
    if (await userRepository.emailTaken(email)) {
      res.status(409).json({ error: "A user with that email already exists" });
      return;
    }
    const id = await userRepository.create({ name, dob, email, role, hashedPassword: await hashPassword(password) });
    audit("user.created", { userId: id, role, by: res.locals.payload.userId });
    res.status(201).location(id).json({ message: `Created a new user with id ${id}` });
  } catch (error) {
    fail(res, error, "createUser");
  } finally {
    delete req.body.password;
  }
};

// Owner or admin. The body is limited to allow-listed fields by updateUserSchema, and the
// repository only writes known fields, so hashedPassword or _id can't be set directly.
export const updateUser = async (req: Request, res: Response) => {
  const id = param(req.params.id);
  const { name, dob, email, password, role } = req.body;
  try {
    // Only an admin may change a role, including their own.
    if (role !== undefined && res.locals.payload.role !== "admin") {
      audit("access.denied", { reason: "role change by non-admin", userId: res.locals.payload.userId });
      res.status(403).json({ error: "Only an admin can change a user's role" });
      return;
    }
    if (email !== undefined && (await userRepository.emailTaken(email, id))) {
      res.status(409).json({ error: "Unable to update user" });
      return;
    }

    const changes: UserChanges = { name, dob, email, role };
    if (password !== undefined) changes.hashedPassword = await hashPassword(password);

    if (!(await userRepository.update(id, changes))) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    audit(role !== undefined ? "user.role_changed" : "user.updated", {
      userId: id,
      newRole: role,
      by: res.locals.payload.userId,
    });
    res.status(200).json({ message: "user updated" });
  } catch (error) {
    fail(res, error, "updateUser");
  } finally {
    delete req.body.password;
  }
};

// Admin only.
export const deleteUser = async (req: Request, res: Response) => {
  const id = param(req.params.id);
  try {
    if (!(await userRepository.deleteById(id))) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    audit("user.deleted", { userId: id, by: res.locals.payload.userId });
    res.status(200).json({ message: "User deleted" });
  } catch (error) {
    fail(res, error, "deleteUser");
  }
};

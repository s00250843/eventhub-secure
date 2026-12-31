import { Router } from "express";
import { z } from "zod";
import { getUsers, getUserById, createUser, deleteUser, updateUser } from "../controllers/user";
import {
  requireAdmin,
  requireOrganiserOrAdmin,
  requireSelfOrAdmin,
  validJWTProvided,
} from "../middleware/auth.middleware";
import { validate, validateQuery } from "../middleware/validate.middleware";
import { createUserSchema, updateUserSchema } from "../models/user";

const router = Router();

// One optional search string, max 50 characters (rejects ?search[$ne]=x and repeated params).
const searchQuery = z.object({ search: z.string().max(50).optional() }).strict();

// Deny by default: every /users route needs a valid login token.
router.use(validJWTProvided);

router.get("/", requireOrganiserOrAdmin, validateQuery(searchQuery), getUsers); // organisers pick participants
router.get("/:id", requireSelfOrAdmin, getUserById); // own record only, or admin
router.post("/", requireAdmin, validate(createUserSchema), createUser); // public sign-up is /auth/register
router.put("/:id", requireSelfOrAdmin, validate(updateUserSchema), updateUser); // allow-listed fields
router.delete("/:id", requireAdmin, deleteUser);

export default router;

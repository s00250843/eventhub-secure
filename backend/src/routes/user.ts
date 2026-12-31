import { Router } from "express";
import { getUsers, getUserById, createUser, deleteUser, updateUser } from "../controllers/user";
import { validJWTProvided } from "../middleware/auth.middleware";

const router = Router();

router.get("/", getUsers);
router.get("/:id", getUserById);
router.post("/", createUser);
router.put("/:id", updateUser);
router.delete("/:id", validJWTProvided, deleteUser);

export default router;

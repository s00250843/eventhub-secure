import { Router } from "express";
import { handleLogin, handleRegister } from "../controllers/auth";
import { validate } from "../middleware/validate.middleware";
import { registerUserSchema } from "../models/user";

const router = Router();

router.post("/", handleLogin);
router.post("/register", validate(registerUserSchema), handleRegister);

export default router;

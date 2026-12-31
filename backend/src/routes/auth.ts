import { Router } from "express";
import rateLimit from "express-rate-limit";
import { handleLogin, handleLogout, handleRegister } from "../controllers/auth";
import { validate } from "../middleware/validate.middleware";
import { validJWTProvided } from "../middleware/auth.middleware";
import { loginSchema, registerUserSchema } from "../models/user";
import { config } from "../config";

const router = Router();

// At most 10 login/register attempts per IP per 15 minutes: slows brute force and
// credential stuffing.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.authRateLimit,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again later." },
});

// Login body must be two plain strings; blocks NoSQL operator injection.
router.post("/", authLimiter, validate(loginSchema), handleLogin);
router.post("/register", authLimiter, validate(registerUserSchema), handleRegister);
router.post("/logout", validJWTProvided, handleLogout);

export default router;

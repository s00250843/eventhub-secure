import express, { Application, NextFunction, Request, Response } from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import path from "path";
import { config } from "./config";
import eventRouter from "./routes/event";
import userRouter from "./routes/user";
import authRouter from "./routes/auth";
import { rejectPrototypePollution } from "./middleware/validate.middleware";
import { logger } from "./logging/logger";

export const app: Application = express();

// Don't advertise "X-Powered-By: Express" (tells attackers what to look up).
app.disable("x-powered-by");

// Security headers: HSTS (HTTPS only), a strict Content-Security-Policy, no-sniff, no framing
// (clickjacking), and so on.
app.use(helmet());

// Only our own frontend may call the API from a browser.
app.use(cors({ origin: [...config.corsOrigins] }));

// Overall rate limit per IP, plus a small body size limit, to limit flooding.
app.use(rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: "draft-7", legacyHeaders: false }));
app.use(express.json({ limit: "20kb" }));
app.use(rejectPrototypePollution);

// API docs only outside production: no need to hand attackers a map of the API.
if (!config.production) {
  const swaggerDocument = YAML.load(path.join(__dirname, "../openapi.yaml"));
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
}

app.get("/ping", (_req: Request, res: Response) => {
  res.json({ message: "hello from Tadhg" });
});

app.use("/events", eventRouter);
app.use("/users", userRouter);
app.use("/auth", authRouter);

// Last-resort error handler: generic message to the client, details only in the server log.
// Also catches malformed JSON bodies, which Express would otherwise echo back.
app.use((error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  const status = error.status && error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) logger.error({ err: error }, "Unhandled error");
  res.status(status).json({ error: status === 500 ? "Internal server error" : "Bad request" });
});

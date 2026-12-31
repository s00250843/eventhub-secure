import { z } from "zod";
import { Request, Response, NextFunction } from "express";
import { audit } from "../logging/logger";

// Validates and cleans the request body against a schema; anything else is rejected.
export const validate =
  (schema: z.ZodType) => (req: Request, res: Response, next: NextFunction) => {
    const validation = schema.safeParse(req.body);
    if (!validation.success) {
      audit("input.invalid", { path: req.originalUrl, ip: req.ip });
      // Only field paths and messages go back: never the submitted values.
      res.status(400).json({
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      });
      return;
    }
    req.body = validation.data;
    next();
  };

// Same for the query string. Express 5 makes req.query read-only, so the result goes in res.locals.
export const validateQuery =
  (schema: z.ZodType) => (req: Request, res: Response, next: NextFunction) => {
    const validation = schema.safeParse(req.query);
    if (!validation.success) {
      audit("input.invalid", { path: req.originalUrl, ip: req.ip });
      res.status(400).json({ message: "Invalid query" });
      return;
    }
    res.locals.query = validation.data;
    next();
  };

// Blocks prototype pollution: keys like "__proto__" or "constructor" in a JSON body could change
// the behaviour of every object in the app (JavaScript's version of a reflection attack).
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const hasForbiddenKey = (value: unknown, depth = 0): boolean => {
  if (depth > 20 || value === null || typeof value !== "object") return false;
  return Object.keys(value).some(
    (key) => FORBIDDEN_KEYS.has(key) || hasForbiddenKey((value as Record<string, unknown>)[key], depth + 1),
  );
};

export const rejectPrototypePollution = (req: Request, res: Response, next: NextFunction) => {
  if (hasForbiddenKey(req.body) || hasForbiddenKey(req.query)) {
    audit("input.invalid", { reason: "prototype pollution attempt", path: req.originalUrl, ip: req.ip });
    res.status(400).json({ message: "Invalid request" });
    return;
  }
  next();
};

import { z, ZodError } from "zod";
import { Request, Response, NextFunction } from "express";

export const validate =
  (schema: z.ZodObject<any>) =>
  (req: Request, res: Response, next: NextFunction) => {

    // 1. Validate the request body against the schema
    const validation = schema.safeParse(req.body);


    // 2. If validation fails, return 400 with error details
    if (!validation.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.error.issues,
      });
    }

     // 3. If valid, sanitise the data and continue
    req.body = validation.data;

    next();
  };

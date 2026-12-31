import { Request, Response, NextFunction } from "express";
import { verify as jwtVerify } from "jsonwebtoken";
import { ObjectId } from "mongodb";

const getParamValue = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) {
    return value[0] || "";
  }

  return value || "";
};

export const authenticateKey = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const apiKey = req.headers["x-api-key"];

  if (!apiKey) {
    return res
      .status(401)
      .json({ message: "Unauthorized: API key is missing" });
  }
  next();
};

// Validates the Authorization Bearer JWT
export const validJWTProvided = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers?.authorization;
  if (!authHeader || !authHeader?.startsWith("Bearer")) {
    res.status(401).send();
    return;
  }

  const token: string | undefined = authHeader.split(" ")[1];
  if (!token) {
    res.status(401).send();
    return;
  }

  const secret = process.env.JWTSECRET || "not very secret";
  try {
    const payload = jwtVerify(token, secret);
    res.locals.payload = payload;
    next();
  } catch (err) {
    res.status(403).send();
    return;
  }
};

// Allows access only for JWT payloads with role 'organiser' or 'admin' (expects `validJWTProvided` to run first).
export const requireOrganiserOrAdmin = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const role = res.locals.payload?.role;
  if (role === "organiser" || role === "admin") {
    next();
    return;
  }
  res.status(403).send();
};

export const requireEventOwnerOrAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const role = res.locals.payload?.role;
  if (role === "admin") {
    next();
    return;
  }

  if (role !== "organiser") {
    res.status(403).send();
    return;
  }

  const eventId = getParamValue(req.params.id);
  const userId = res.locals.payload?.userId;

  if (!eventId || !userId || !ObjectId.isValid(eventId) || !ObjectId.isValid(userId)) {
    res.status(403).send();
    return;
  }

  const { collections } = await import("../database");
  const event = await collections.events?.findOne({ _id: new ObjectId(eventId) });

  if (!event) {
    res.status(404).send();
    return;
  }

  if (event.createdBy?.toString() === userId) {
    next();
    return;
  }

  res.status(403).send();
};

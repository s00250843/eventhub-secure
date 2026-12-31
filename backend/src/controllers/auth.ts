import { Request, Response } from "express";
import { collections } from "../database";
import { User } from "../models/user";
import * as argon2 from "argon2";
import { sign as jwtSign } from "jsonwebtoken";

// Creates a short-lived JWT containing minimal user identity claims (including role) used by the client and middleware.
const createAccessToken = (user: User | null): string => {
  const secret = process.env.JWTSECRET || "not very secret";
  const expiresTime = "2 hours";
  const payload = {
    userId: user?._id?.toString(),
    email: user?.email,
    name: user?.name,
    role: user?.role,
  };
  return jwtSign(payload, secret, { expiresIn: expiresTime });
};

// Verifies email/password and returns a JWT; uses dummy hashing to reduce timing differences for invalid users.
export const handleLogin = async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const dummyHash = await argon2.hash("time wasting");

  if (!email || !password) {
    res.status(400).json({ message: "Email and password are required" });
    return;
  }

  const user = (await collections.users?.findOne({
    email: email.toLowerCase(),
  })) as unknown as User;

  if (user && user.hashedPassword) {
    const isPasswordValid = await argon2.verify(user.hashedPassword, password);
    if (isPasswordValid) {
      res.status(201).json({ accessToken: createAccessToken(user) });
      return;
    }

    res.status(401).json({
      message: "Invalid email or password!",
    });
    return;
  }

  await argon2.verify(dummyHash, password);
  res.status(401).json({
    message: "Invalid email or password!",
  });
};

export const handleRegister = async (req: Request, res: Response) => {
  const { name, email, dob, password } = req.body;

  try {
    const existingUser = await collections.users?.findOne({
      email: email.toLowerCase(),
    });

    if (existingUser) {
      res.status(400).json({ message: "Email is already registered" });
      return;
    }

    const newUser: User = {
      name,
      dob,
      email: email.toLowerCase(),
      role: "attendee",
      createdAt: new Date(),
      updatedAt: new Date(),
      hashedPassword: await argon2.hash(password),
    };

    const result = await collections.users?.insertOne(newUser);

    if (!result) {
      res.status(500).json({ message: "Failed to create account" });
      return;
    }

    res.status(201).json({ message: "Account created successfully" });
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json({ message: error.message });
      return;
    }

    res.status(500).json({ message: "Failed to create account" });
  }
};

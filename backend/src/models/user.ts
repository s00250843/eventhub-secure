import { ObjectId } from "mongodb";
import { z } from "zod";

export type Role = "organiser" | "attendee" | "admin";

// The stored shape lives in repositories/UserRepository.ts (PII is encrypted there).
export interface User {
  _id?: ObjectId;
  name: string;
  dob: Date;
  email: string;
  role: Role;
  hashedPassword?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

// A short block-list of the most common passwords (Week 4, A07: "block commonly used passwords").
const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890",
  "qwerty123", "qwertyuiop", "iloveyou", "admin123", "letmein1", "welcome1",
  "football", "baseball", "11111111", "00000000", "abc12345", "passw0rd",
]);

// All schemas are .strict(): unknown keys (e.g. hashedPassword, _id, $-operators) are rejected
// rather than silently passed through to MongoDB.
const nameField = z.string().trim().min(1).max(100);
const dobField = z.coerce.date().min(new Date("1900-01-01")).max(new Date());
const emailField = z.string().trim().toLowerCase().max(254).email();
const passwordField = z
  .string()
  .min(8)
  .max(64)
  .refine((p) => !COMMON_PASSWORDS.has(p.toLowerCase()), { message: "Password is too common" });
const roleField = z.enum(["organiser", "attendee", "admin"]);

export const createUserSchema = z
  .object({
    name: nameField,
    dob: dobField,
    email: emailField,
    role: roleField,
    password: passwordField,
  })
  .strict();

export const registerUserSchema = z
  .object({
    name: nameField,
    dob: dobField,
    email: emailField,
    password: passwordField,
  })
  .strict();

// Every field optional, but only these fields can ever reach $set. `role` is further
// restricted to admins in the controller.
export const updateUserSchema = z
  .object({
    name: nameField,
    dob: dobField,
    email: emailField,
    password: passwordField,
    role: roleField,
  })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "No fields to update",
  });

// Login fields must be plain strings, so `{"email": {"$ne": null}}` is rejected.
export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(254),
    password: z.string().min(1).max(64),
  })
  .strict();

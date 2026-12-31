import { ObjectId } from "mongodb";
import { z } from "zod";

export interface User {
  _id?: ObjectId;
  name: string;
  dob: Date;
  email: string;
  role: "organiser" | "attendee" | "admin";
  password?: string;
  hashedPassword?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export const createUserSchema = z.object({
  name: z.string().min(1),
  dob: z.coerce.date(),
  email: z.string().email(),
  role: z.enum(["organiser", "attendee", "admin"]),
  password: z.string().min(8).max(64),
});

export const registerUserSchema = z.object({
  name: z.string().min(1),
  dob: z.coerce.date(),
  email: z.string().email(),
  password: z.string().min(8).max(64),
});

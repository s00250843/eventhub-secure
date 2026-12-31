import { ObjectId } from "mongodb";
import { z } from "zod";

export const eventCategorySchema = z.enum([
  "music",
  "sports",
  "tech",
  "community",
  "other",
]);

export const eventStatusSchema = z.enum([
  "draft",
  "published",
  "cancelled",
  "completed",
]);

export type EventCategory = z.infer<typeof eventCategorySchema>;
export type EventStatus = z.infer<typeof eventStatusSchema>;

export interface Event {
  _id?: ObjectId;
  name: string;
  description: string;
  date: Date;
  location: string;
  category?: EventCategory;
  status?: EventStatus;
  imageUrl?: string;
  thumbnailUrl?: string;
  createdBy?: ObjectId;
  participantCount?: number;
  // Kept as ObjectId[] for now so the existing participant logic keeps working.
  participants?: ObjectId[];
  maxCapacity?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

// Only https image links: blocks javascript:, data: and plain-http URLs.
const httpsUrl = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((u) => u.startsWith("https://"), { message: "Image URLs must use https" });

const eventFields = {
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(5000),
  date: z.coerce.date(),
  location: z.string().trim().min(1).max(200),
  category: eventCategorySchema.optional(),
  status: eventStatusSchema.optional(),
  imageUrl: httpsUrl.optional(),
  thumbnailUrl: httpsUrl.optional(),
  maxCapacity: z.number().int().positive().max(100000).optional(),
};

// .strict(): unknown keys such as createdBy, participants or $-operators are rejected, so the
// owner of an event or its participant list can't be overwritten through the body.
export const createEventSchema = z.object(eventFields).strict();

export const updateEventSchema = z
  .object(eventFields)
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: "No fields to update" });

export const objectIdString = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");

export const addParticipantSchema = z.object({ userId: objectIdString }).strict();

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

export const createEventSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  date: z.coerce.date(),
  location: z.string().trim().min(1),
  category: eventCategorySchema.optional(),
  status: eventStatusSchema.optional(),
  imageUrl: z.string().trim().url().optional(),
  thumbnailUrl: z.string().trim().url().optional(),
  maxCapacity: z.number().positive().optional(),
});

export const updateEventSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    description: z.string().trim().min(1).optional(),
    date: z.coerce.date().optional(),
    location: z.string().trim().min(1).optional(),
    category: eventCategorySchema.optional(),
    status: eventStatusSchema.optional(),
    imageUrl: z.string().trim().url().optional(),
    thumbnailUrl: z.string().trim().url().optional(),
    maxCapacity: z.number().positive().optional(),
  })
  .strict();

export const addParticipantSchema = z.object({
  userId: z.string().trim().min(1),
});

import { ObjectId } from "mongodb";
import { z } from "zod";

export interface Registration {
  _id?: ObjectId;
  eventId: ObjectId;
  userId: ObjectId;
  registeredAt: Date;
}

export const createRegistrationSchema = z.object({
  eventId: z.string().trim().min(1),
  userId: z.string().trim().min(1),
});

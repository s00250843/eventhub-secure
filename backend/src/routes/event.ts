import { Router } from "express";
import { z } from "zod";
import {
  getEvents,
  getEventById,
  createEvent,
  deleteEvent,
  updateEvent,
  addParticipant,
  removeParticipant,
  getParticipants,
} from "../controllers/events";
import { validate, validateQuery } from "../middleware/validate.middleware";
import { requireEventOwnerOrAdmin, requireOrganiserOrAdmin, validJWTProvided } from "../middleware/auth.middleware";
import { createEventSchema, updateEventSchema, addParticipantSchema } from "../models/events";

const router = Router();

const searchQuery = z.object({ search: z.string().max(50).optional() }).strict(); //

// Browsing events stays public.
router.get("/", validateQuery(searchQuery), getEvents);
router.get("/:id", getEventById);

router.post("/", validJWTProvided, requireOrganiserOrAdmin, validate(createEventSchema), createEvent);
router.put("/:id", validJWTProvided, requireEventOwnerOrAdmin, validate(updateEventSchema), updateEvent);
router.delete("/:id", validJWTProvided, requireEventOwnerOrAdmin, deleteEvent);

// Participant routes: now need a login and must be the event's owner (or admin).
router.get("/:eventId/participants", validJWTProvided, requireEventOwnerOrAdmin, getParticipants);
router.post("/:eventId/participants", validJWTProvided, requireEventOwnerOrAdmin, validate(addParticipantSchema), addParticipant);
router.delete("/:eventId/participants/:userId", validJWTProvided, requireEventOwnerOrAdmin, removeParticipant);

export default router;

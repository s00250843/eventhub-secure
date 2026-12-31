import { Router } from "express";
import {
  getEvents,
  getEventById,
  createEvent,
  deleteEvent,
  updateEvent,
  addParticipant,
  removeParticipant,
  getParticipants
} from "../controllers/events";
import { validate } from "../middleware/validate.middleware";
import {
  requireEventOwnerOrAdmin,
  requireOrganiserOrAdmin,
  validJWTProvided,
} from "../middleware/auth.middleware";
import { createEventSchema, updateEventSchema, addParticipantSchema } from "../models/events";

const router = Router();

router.get("/", getEvents);
router.get("/:id", getEventById);
router.post("/", validJWTProvided, requireOrganiserOrAdmin, validate(createEventSchema), createEvent);
router.put("/:id", validJWTProvided, requireEventOwnerOrAdmin, validate(updateEventSchema), updateEvent);
router.delete("/:id", validJWTProvided, requireEventOwnerOrAdmin, deleteEvent);

router.post(
  "/:eventId/participants",
  validJWTProvided,
  requireOrganiserOrAdmin,
  validate(addParticipantSchema),
  addParticipant,
);
router.delete(
  "/:eventId/participants/:userId",
  validJWTProvided,
  requireOrganiserOrAdmin,
  removeParticipant,
);
router.get("/:eventId/participants", getParticipants);

export default router;

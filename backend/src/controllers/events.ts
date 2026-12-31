import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { Event } from "../models/events";
import { eventRepository } from "../repositories/EventRepository";
import { userRepository } from "../repositories/UserRepository";
import { audit, logger } from "../logging/logger";

const param = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] || "" : value || "");

const fail = (res: Response, error: unknown, action: string) => {
  logger.error({ err: error }, `${action} failed`);
  res.status(500).json({ error: "Internal server error" });
};

// Public event views show how many people are going, not who.
const toPublic = ({ participants, ...event }: Event) => ({
  ...event,
  participantCount: participants?.length ?? 0,
});

export const getEvents = async (_req: Request, res: Response) => {
  try {
    res.status(200).json((await eventRepository.list(res.locals.query?.search)).map(toPublic));
  } catch (error) {
    fail(res, error, "getEvents");
  }
};

export const getEventById = async (req: Request, res: Response) => {
  try {
    const event = await eventRepository.findById(param(req.params.id));
    if (!event) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    res.status(200).json(toPublic(event));
  } catch (error) {
    fail(res, error, "getEventById");
  }
};

// Body validated by createEventSchema (.strict), so createdBy/participants can't be injected.
export const createEvent = async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const event: Event = {
      ...req.body,
      createdBy: new ObjectId(res.locals.payload.userId as string),
      participantCount: 0,
      participants: [],
      createdAt: now,
      updatedAt: now,
    };
    const id = await eventRepository.create(event);
    res.status(201).location(id).json({ message: `Created a new event with id ${id}` });
  } catch (error) {
    fail(res, error, "createEvent");
  }
};

// Owner or admin. Body validated by updateEventSchema (.strict).
export const updateEvent = async (req: Request, res: Response) => {
  try {
    if (!(await eventRepository.update(param(req.params.id), req.body))) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    res.status(200).json({ message: "event updated" });
  } catch (error) {
    fail(res, error, "updateEvent");
  }
};

export const deleteEvent = async (req: Request, res: Response) => {
  const id = param(req.params.id);
  try {
    if (!(await eventRepository.deleteById(id))) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    audit("event.deleted", { eventId: id, by: res.locals.payload.userId });
    res.status(200).json({ message: "Event deleted" });
  } catch (error) {
    fail(res, error, "deleteEvent");
  }
};

// Owner or admin (checked in routes).
export const addParticipant = async (req: Request, res: Response) => {
  const eventId = param(req.params.eventId);
  const { userId } = req.body as { userId: string };
  try {
    if (!(await userRepository.exists(userId))) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    // Fails if the user is already listed or the event is full.
    if (!(await eventRepository.addParticipant(eventId, userId))) {
      res.status(409).json({ error: "User is already a participant or the event is full" });
      return;
    }
    audit("event.participant_added", { eventId, userId, by: res.locals.payload.userId });
    res.status(200).json({ message: "Participant added" });
  } catch (error) {
    fail(res, error, "addParticipant");
  }
};

// Owner or admin (checked in routes).
export const removeParticipant = async (req: Request, res: Response) => {
  const eventId = param(req.params.eventId);
  const userId = param(req.params.userId);
  try {
    if (!(await eventRepository.removeParticipant(eventId, userId))) {
      res.status(404).json({ error: "Event not found or user was not a participant" });
      return;
    }
    audit("event.participant_removed", { eventId, userId, by: res.locals.payload.userId });
    res.status(200).json({ message: "Participant removed" });
  } catch (error) {
    fail(res, error, "removeParticipant");
  }
};

// Owner or admin. Returns only participant IDs and names: no emails, DOBs or password hashes.
export const getParticipants = async (req: Request, res: Response) => {
  try {
    const event = await eventRepository.findById(param(req.params.eventId));
    if (!event) {
      res.status(404).json({ error: "Event not found" });
      return;
    }
    const participants = event.participants?.length ? await userRepository.findNames(event.participants) : [];
    res.status(200).json({
      eventId: event._id?.toString(),
      eventName: event.name,
      participantCount: participants.length,
      maxCapacity: event.maxCapacity,
      participants,
    });
  } catch (error) {
    fail(res, error, "getParticipants");
  }
};

import { Request, Response } from "express";
import { collections } from "../database";
import { Event } from "../models/events";
import { ObjectId } from "mongodb";
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";

const lambdaRegion = process.env.AWS_REGION || "";
const notificationFunctionName =
  process.env.AWS_LAMBDA_NOTIFICATION_FUNCTION_NAME || "";

const lambdaClient = new LambdaClient({
  region: lambdaRegion,
});

const getParamValue = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) {
    return value[0] || "";
  }

  return value || "";
};

const triggerRegistrationNotification = async ({
  eventId,
  eventName,
  userId,
  userEmail,
  userName,
}: {
  eventId: string;
  eventName: string;
  userId: string;
  userEmail?: string;
  userName?: string;
}) => {
  if (!lambdaRegion || !notificationFunctionName) {
    return;
  }

  const payload = {
    type: "event.registration.created",
    eventId,
    eventName,
    userId,
    userEmail,
    userName,
    triggeredAt: new Date().toISOString(),
  };

  try {
    await lambdaClient.send(
      new InvokeCommand({
        FunctionName: notificationFunctionName,
        InvocationType: "Event",
        Payload: Buffer.from(JSON.stringify(payload)),
      }),
    );
  } catch (error) {
    console.error("Failed to invoke registration notification lambda:", error);
  }
};

export const getEvents = async (req: Request, res: Response) => {
  try {
    const filter: any = {};

    // Simple search query - searches across name, description, and location
    if (req.query.search) {
      const searchTerm = req.query.search as string;
      filter.$or = [
        { name: { $regex: searchTerm, $options: "i" } }, // 'i' stands for case insensitive
        { description: { $regex: searchTerm, $options: "i" } },
        { location: { $regex: searchTerm, $options: "i" } },
      ];
    }

    const events = await collections.events?.find(filter).toArray();

    if (!events) {
      return res
        .status(500)
        .json({ error: "Events collection not initialized" });
    }

    res.status(200).json(events);
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json({ error: error.message });
    } else {
      res.status(500).json({ error: "An unknown error occurred" });
    }
  }
};

export const getEventById = async (req: Request, res: Response) => {
  const id = getParamValue(req.params.id);
  try {
    if (!ObjectId.isValid(id)) {
      res.status(400).json({ error: `Invalid event ID: ${id}` });
      return;
    }

    const event = await collections.events?.findOne({ _id: new ObjectId(id) });

    if (event) {
      res.status(200).json(event);
    } else {
      res.status(404).json({ error: `Event with id ${id} not found` });
    }
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json({ error: error.message });
    } else {
      res.status(500).json({ error: "An unknown error occurred" });
    }
  }
};

export const createEvent = async (req: Request, res: Response) => {
  const {
    name,
    description,
    location,
    date,
    category,
    status,
    imageUrl,
    thumbnailUrl,
    maxCapacity,
  } = req.body;

  const newEvent: Event = {
    name,
    description,
    location,
    date,
    category,
    status,
    imageUrl,
    thumbnailUrl,
    createdBy: res.locals.payload?.userId
      ? new ObjectId(res.locals.payload.userId)
      : undefined,
    participantCount: 0,
    participants: [],
    maxCapacity,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  try {
    const result = await collections.events?.insertOne(newEvent);

    if (result) {
      res
        .status(201)
        .location(`${result.insertedId}`)
        .json({ message: `Created a new event with id ${result.insertedId}` });
    } else {
      res.status(500).send("Failed to create a new event");
    }
  } catch (error) {
    if (error instanceof Error) {
      console.log(`Issue inserting event: ${error.message}`);
    } else {
      console.log(`Unknown error: ${error}`);
    }
    res.status(400).send("Unable to create new event");
  }
};

export const deleteEvent = async (req: Request, res: Response) => {
  const id = getParamValue(req.params.id);

  try {
    const query = { _id: new ObjectId(id) };
    const result = await collections.events?.deleteOne(query);

    if (result && result.deletedCount) {
      res
        .status(200)
        .json({ message: `Successfully deleted event with id ${id}` });
    } else {
      res.status(404).send(`Unable to find event with id: ${id}`);
    }
  } catch (error) {
    if (error instanceof Error) {
      console.log(`Issue deleting event: ${error.message}`);
    } else {
      console.log(`Unknown error: ${error}`);
    }
    res.status(400).send(`Unable to delete event with id: ${id}`);
  }
};

export const updateEvent = async (req: Request, res: Response) => {
  const id = getParamValue(req.params.id);

  try {
    if (!ObjectId.isValid(id)) {
      res.status(400).send(`Invalid event ID: ${id}`);
      return;
    }

    const updatedEvent = req.body as Partial<Event>;

    const result = await collections.events?.updateOne(
      { _id: new ObjectId(id) },
      { $set: updatedEvent },
    );

    if (result) {
      res.status(200).json({ message: `event updated` });
      return;
    } else {
      res.status(500).json({ message: `Faliled to update event` });
      return;
    }
  } catch (error) {
    console.error(error);
    res.status(400).send(`Unable to update event`);
    return;
  }
};

export const addParticipant = async (req: Request, res: Response) => {
  const eventId = getParamValue(req.params.eventId);
  const userId: string = req.body.userId;

  try {
    if (!userId) {
      res.status(400).json({ error: "userId is required in request body" });
      return;
    }

    if (!ObjectId.isValid(eventId) || !ObjectId.isValid(userId)) {
      res.status(400).json({ error: "Invalid event ID or user ID" });
      return;
    }

    const userExists = await collections.users?.findOne({
      _id: new ObjectId(userId),
    });
    if (!userExists) {
      res.status(404).json({ error: `User with id ${userId} not found` });
      return;
    }

    const event = await collections.events?.findOne({
      _id: new ObjectId(eventId),
    });
    if (!event) {
      res.status(404).json({ error: `Event with id ${eventId} not found` });
      return;
    }

    if (event.participants?.some((p: ObjectId) => p.toString() === userId)) {
      res.status(400).json({ error: "User is already a participant" });
      return;
    }

    if (
      event.maxCapacity &&
      event.participants &&
      event.participants.length >= event.maxCapacity
    ) {
      res.status(400).json({ error: "Event is at maximum capacity" });
      return;
    }

    const result = await collections.events?.updateOne(
      { _id: new ObjectId(eventId) },
      { $push: { participants: new ObjectId(userId) } as any },
    );

    if (result?.modifiedCount) {
      await triggerRegistrationNotification({
        eventId,
        eventName: event.name,
        userId,
        userEmail: userExists.email,
        userName: userExists.name,
      });

      res
        .status(200)
        .json({ message: `User ${userId} added to event ${eventId}` });
    } else {
      res.status(500).json({ error: "Failed to add participant" });
    }
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json({ error: error.message });
    } else {
      res.status(500).json({ error: "An unknown error occurred" });
    }
  }
};

export const removeParticipant = async (req: Request, res: Response) => {
  const eventId = getParamValue(req.params.eventId);
  const userId = getParamValue(req.params.userId);

  try {
    if (!ObjectId.isValid(eventId) || !ObjectId.isValid(userId)) {
      res.status(400).json({ error: "Invalid event ID or user ID" });
      return;
    }

    const result = await collections.events?.updateOne(
      { _id: new ObjectId(eventId) },
      { $pull: { participants: new ObjectId(userId) } as any },
    );

    if (result?.modifiedCount) {
      res
        .status(200)
        .json({ message: `User ${userId} removed from event ${eventId}` });
    } else {
      res
        .status(404)
        .json({ error: "Event not found or user was not a participant" });
    }
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json({ error: error.message });
    } else {
      res.status(500).json({ error: "An unknown error occurred" });
    }
  }
};

export const getParticipants = async (req: Request, res: Response) => {
  const eventId = getParamValue(req.params.eventId);

  try {
    if (!ObjectId.isValid(eventId)) {
      res.status(400).json({ error: "Invalid event ID" });
      return;
    }

    const event = await collections.events?.findOne({
      _id: new ObjectId(eventId),
    });

    if (!event) {
      res.status(404).json({ error: `Event with id ${eventId} not found` });
      return;
    }

    if (!event.participants || event.participants.length === 0) {
      res.status(200).json([]);
      return;
    }

    const participants = await collections.users
      ?.find({
        _id: { $in: event.participants },
      })
      .toArray();

    res.status(200).json({
      eventId,
      eventName: event.name,
      participantCount: participants?.length || 0,
      maxCapacity: event.maxCapacity,
      participants: participants || [],
    });
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json({ error: error.message });
    } else {
      res.status(500).json({ error: "An unknown error occurred" });
    }
  }
};

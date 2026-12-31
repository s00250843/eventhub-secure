import { Document } from "mongodb";
import { BaseRepository } from "./BaseRepository";
import { Event } from "../models/events";

// Events hold no PII, so this subclass needs no encryption; it reuses the shared
// findById/deleteById from BaseRepository and adds event-specific queries. [Inheritance]
export class EventRepository extends BaseRepository<Event> {
  protected readonly collectionName = "events" as const;

  protected fromStored(doc: Document): Event {
    return doc as Event;
  }

  // Search text is escaped so it's matched literally, never run as a regex pattern.
  async list(search?: string): Promise<Event[]> {
    const filter: Document = {};
    if (search) {
      const pattern = escapeRegex(search);
      filter.$or = [
        { name: { $regex: pattern, $options: "i" } },
        { description: { $regex: pattern, $options: "i" } },
        { location: { $regex: pattern, $options: "i" } },
      ];
    }
    const docs = await this.collection.find(filter).toArray();
    return docs.map((doc) => this.fromStored(doc));
  }

  async create(event: Event): Promise<string> {
    const result = await this.collection.insertOne({ ...event });
    return result.insertedId.toString();
  }

  async update(id: string, changes: Partial<Event>): Promise<boolean> {
    const _id = BaseRepository.toObjectId(id);
    if (!_id) return false;
    const result = await this.collection.updateOne({ _id }, { $set: { ...changes, updatedAt: new Date() } });
    return result.matchedCount === 1;
  }

  // The capacity and duplicate checks are part of the update filter, so two requests at the same
  // moment can't overfill an event (no gap between "check" and "write").
  async addParticipant(eventId: string, userId: string): Promise<boolean> {
    const _id = BaseRepository.toObjectId(eventId);
    const user = BaseRepository.toObjectId(userId);
    if (!_id || !user) return false;
    const result = await this.collection.updateOne(
      {
        _id,
        participants: { $ne: user },
        $or: [
          { maxCapacity: { $exists: false } },
          { maxCapacity: null },
          { $expr: { $lt: [{ $size: { $ifNull: ["$participants", []] } }, "$maxCapacity"] } },
        ],
      },
      { $push: { participants: user }, $inc: { participantCount: 1 } } as Document,
    );
    return result.modifiedCount === 1;
  }

  async removeParticipant(eventId: string, userId: string): Promise<boolean> {
    const _id = BaseRepository.toObjectId(eventId);
    const user = BaseRepository.toObjectId(userId);
    if (!_id || !user) return false;
    const result = await this.collection.updateOne(
      { _id, participants: user },
      { $pull: { participants: user }, $inc: { participantCount: -1 } } as Document,
    );
    return result.modifiedCount === 1;
  }
}

// Escapes regex metacharacters so user text is matched literally.
export const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const eventRepository = new EventRepository();


import { MongoClient, Db, Collection } from "mongodb";
import { config } from "./config";
import { logger } from "./logging/logger";

// Connection string (which includes the DB password) comes from config, which has already
// removed it from process.env.
const client = new MongoClient(config.dbConnString);

export const collections: {
  users?: Collection;
  events?: Collection;
  registrations?: Collection;
} = {};

let db: Db;

export async function initDb(): Promise<void> {
  try {
    await client.connect();
    db = client.db(config.dbName);
    collections.users = db.collection("users");
    collections.events = db.collection("events");
    collections.registrations = db.collection("registrations");
    logger.info({ db: config.dbName }, "Connected to database");
  } catch (error) {
    // Log the detail on the server only; the message may contain the host name.
    logger.error({ err: error }, "Database connection failed");
    throw error;
  }
}

export async function closeDb(): Promise<void> {
  await client.close();
}

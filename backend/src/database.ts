import { MongoClient, Db, Collection } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

const connectionString: string = process.env.DB_CONN_STRING || "";
const dbName: string = process.env.DB_NAME || "eventhub";
const client = new MongoClient(connectionString);

export const collections: {
  users?: Collection;
  events?: Collection;
  registrations?: Collection;
} = {};

if (connectionString == "") {
  throw new Error("No connection string  in .env");
}

let db: Db;

export async function initDb(): Promise<void> {
  try {
    await client.connect();
    db = client.db(dbName);
    const usersCollection: Collection = db.collection("users");
    collections.users = usersCollection;
    const eventsCollection: Collection = db.collection("events");
    collections.events = eventsCollection;
    const registrationsCollection: Collection = db.collection("registrations");
    collections.registrations = registrationsCollection;
    console.log(`Successfully connected to database: ${dbName}`);
  } catch (error) {
    if (error instanceof Error) {
      console.error(`issue with db connection: ${error.message}`);
      throw error;
    } else {
      console.error(`error with ${error}`);
      throw new Error(String(error));
    }
  }
}

import { MongoMemoryServer } from "mongodb-memory-server";
import type { Application } from "express";
import request from "supertest";

// Starts a throw-away MongoDB and loads the app against it.
export const startApp = async () => {
  const mongod = await MongoMemoryServer.create();
  process.env.DB_CONN_STRING = mongod.getUri();
  try {
    const { app } = await import("../../app");
    const db = await import("../../database");
    const { userRepository } = await import("../../repositories/UserRepository");
    await db.initDb();
    await userRepository.ensureIndexes();
    const stop = async () => {
      await db.closeDb();
      await mongod.stop();
    };
    return { app: app as Application, db, userRepository, stop };
  } catch (error) {
    await mongod.stop(); // don't leave a database running if startup fails
    throw error;
  }
};

// Creates a user directly in the database and logs in, returning their id and token.
export const makeUser = async (
  app: Application,
  userRepository: typeof import("../../repositories/UserRepository").userRepository,
  role: "attendee" | "organiser" | "admin",
  email: string,
) => {
  const { hashPassword } = await import("../../security/passwords");
  const password = "Correct-Horse-9";
  const id = await userRepository.create({
    name: `${role} user`,
    dob: new Date("1995-05-05"),
    email,
    role,
    hashedPassword: await hashPassword(password),
  });
  const res = await request(app).post("/auth").send({ email, password }).expect(201);
  return { id, token: `Bearer ${res.body.accessToken}`, password };
};

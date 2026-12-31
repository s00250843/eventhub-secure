import { Request, Response } from "express";
import { collections } from "../database";
import { User } from "../models/user";
import { ObjectId } from "mongodb";
import * as argon2 from "argon2";

const getParamValue = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) {
    return value[0] || "";
  }

  return value || "";
};

export const getUsers = async (req: Request, res: Response) => {
  try {
    const filter: any = {};

    // Simple search query - searches across name and role
    if (req.query.search) {
      const searchTerm = req.query.search as string;
      filter.$or = [
        { name: { $regex: searchTerm, $options: 'i' } },
        { role: { $regex: searchTerm, $options: 'i' } }
      ];
    }

    // Fetches users with optional search filtering while explicitly excluding hashed passwords from API responses.
    const users = await collections.users
      ?.find(filter)
      .project({ hashedPassword: 0 })
      .toArray();

    if (!users) {
      return res
        .status(500)
        .json({ error: "Users collection not initialized" });
    }

    res.status(200).json(users);
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json({ error: error.message });
    } else {
      res.status(500).json({ error: "An unknown error occurred" });
    }
  }
};

export const getUserById = async (req: Request, res: Response) => {
  const id = getParamValue(req.params.id);
  try {
    if (!ObjectId.isValid(id)) {
      res.status(400).json({ error: `Invalid user ID: ${id}` });
      return;
    }

    // Fetches a single user by Mongo ObjectId while excluding hashed passwords from API responses.
    const user = await collections.users?.findOne(
      { _id: new ObjectId(id) },
      { projection: { hashedPassword: 0 } },
    );
    
    if (user) {
      res.status(200).json(user);
    } else {
      res.status(404).json({ error: `User with id ${id} not found` });
    }
  } catch (error) {
    if (error instanceof Error) {
      res.status(500).json({ error: error.message });
    } else {
      res.status(500).json({ error: "An unknown error occurred" });
    }
  }
};

export const createUser = async (req: Request, res: Response) => {
  const { name, dob, role, email, password } = req.body;

  try {
    // Creates a user by validating uniqueness of email and storing only an argon2 hashed password (never plaintext).
    const existingUser = await collections.users?.findOne({
      email: email?.toLowerCase(),
    });

    if (existingUser) {
      res.status(400).json({ error: "existing email" });
      return;
    }

    const newUser: User = {
      name,
      dob,
      role,
      email: email?.toLowerCase(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    newUser.hashedPassword = await argon2.hash(password);

    const result = await collections.users?.insertOne(newUser);

    if (result) {
      res
        .status(201)
        .location(`${result.insertedId}`)
        .json({ message: `Created a new user with id ${result.insertedId}` });
    } else {
      res.status(500).json({ error: "Failed to create a new user." });
    }
  } catch (error) {
    if (error instanceof Error) {
      console.log(`Issue inserting user: ${error.message}`);
    } else {
      console.log(`Unknown error: ${error}`);
    }
    res.status(500).json({ error: "Failed to create a new user." });
  }
};

export const updateUser = async (req: Request, res: Response) => {
  const id = getParamValue(req.params.id);

  try {
    if (!ObjectId.isValid(id)) {
      res.status(400).send(`Invalid user ID: ${id}`);
      return;
    }

    const updatedUser = req.body as Partial<User>;

    const result = await collections.users?.updateOne(
      { _id: new ObjectId(id) },
      { $set: updatedUser },
    );

    if (result) {
      res.status(200).json({ message: `user updated` });
      return;
    } else {
      res.status(500).json({ message: `Failed to update user` });
      return;
    }
  } catch (error) {
    console.error(error);
    res.status(400).send(`Unable to update user`);
    return;
  }
};

export const deleteUser = async (req: Request, res: Response) => {
  const id = getParamValue(req.params.id);

  try {
    const query = { _id: new ObjectId(id) };
    const result = await collections.users?.deleteOne(query);

    if (result && result.deletedCount) {
      res
        .status(200)
        .json({ message: `Successfully deleted user with id ${id}` });
    } else {
      res.status(404).send(`Unable to find user with id: ${id}`);
    }
  } catch (error) {
    if (error instanceof Error) {
      console.log(`Issue deleting user: ${error.message}`);
    } else {
      console.log(`Unknown error: ${error}`);
    }
    res.status(400).send(`Unable to delete user with id: ${id}`);
  }
};

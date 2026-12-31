import { Document, ObjectId } from "mongodb";
import { BaseRepository } from "./BaseRepository";
import { FieldCipher } from "../security/fieldCipher";
import { config } from "../config";
import { Role } from "../models/user";

// What the rest of the app sees: decrypted, and never includes the password hash.
export interface PublicUser {
  _id: string;
  name: string;
  dob: string;
  email: string;
  role: Role;
  createdAt?: Date;
}

export interface NewUser {
  name: string;
  dob: Date;
  email: string;
  role: Role;
  hashedPassword: string;
}

export interface UserChanges {
  name?: string;
  dob?: Date;
  email?: string;
  role?: Role;
  hashedPassword?: string;
}

// How a user is stored in MongoDB. Name, DOB and email exist only as AES-256-GCM ciphertext,
// plus an HMAC blind index of the email for lookups.
//   { nameEnc, dobEnc, emailEnc, emailIndex, role, hashedPassword, createdAt, updatedAt }
export class UserRepository extends BaseRepository<PublicUser> {
  protected readonly collectionName = "users" as const;
  readonly #cipher: FieldCipher;

  constructor(cipher: FieldCipher) {
    super();
    this.#cipher = cipher;
  }

  protected fromStored(doc: Document): PublicUser {
    return {
      _id: doc._id.toString(),
      name: this.#cipher.decrypt(doc.nameEnc, "user.name"),
      dob: this.#cipher.decrypt(doc.dobEnc, "user.dob"),
      email: this.#cipher.decrypt(doc.emailEnc, "user.email"),
      role: doc.role,
      createdAt: doc.createdAt,
    };
  }

  // Turns plaintext changes into the encrypted stored form. Only these fields can ever be written.
  #toStored(changes: UserChanges): Document {
    const stored: Document = {};
    if (changes.name !== undefined) stored.nameEnc = this.#cipher.encrypt(changes.name, "user.name");
    if (changes.dob !== undefined) stored.dobEnc = this.#cipher.encrypt(changes.dob.toISOString(), "user.dob");
    if (changes.email !== undefined) {
      stored.emailEnc = this.#cipher.encrypt(changes.email, "user.email");
      stored.emailIndex = this.#cipher.blindIndex(changes.email);
    }
    if (changes.role !== undefined) stored.role = changes.role;
    if (changes.hashedPassword !== undefined) stored.hashedPassword = changes.hashedPassword;
    return stored;
  }

  // Unique index on the blind index, so duplicate emails are impossible even under a race.
  async ensureIndexes(): Promise<void> {
    await this.collection.createIndex({ emailIndex: 1 }, { unique: true });
  }

  async create(user: NewUser): Promise<string> {
    const now = new Date();
    const result = await this.collection.insertOne({ ...this.#toStored(user), createdAt: now, updatedAt: now });
    return result.insertedId.toString();
  }

  async update(id: string, changes: UserChanges): Promise<boolean> {
    const _id = BaseRepository.toObjectId(id);
    if (!_id) return false;
    const result = await this.collection.updateOne(
      { _id },
      { $set: { ...this.#toStored(changes), updatedAt: new Date() } },
    );
    return result.matchedCount === 1;
  }

  // For login only: returns the hash alongside the user. `$eq` keeps it a literal match.
  async findForLogin(email: string): Promise<{ user: PublicUser; hashedPassword: string } | null> {
    const doc = await this.collection.findOne({ emailIndex: { $eq: this.#cipher.blindIndex(email) } });
    if (!doc || typeof doc.hashedPassword !== "string") return null;
    return { user: this.fromStored(doc), hashedPassword: doc.hashedPassword };
  }

  async emailTaken(email: string, exceptId?: string): Promise<boolean> {
    const filter: Document = { emailIndex: { $eq: this.#cipher.blindIndex(email) } };
    const except = exceptId ? BaseRepository.toObjectId(exceptId) : null;
    if (except) filter._id = { $ne: except };
    return (await this.collection.findOne(filter, { projection: { _id: 1 } })) !== null;
  }

  // Names are encrypted, so the database can't search them. Users are decrypted and filtered here
  // with a plain substring match (no regex, so no ReDoS). Fine at this app's size; a large system
  // would use a dedicated search index.
  async list(search?: string): Promise<Pick<PublicUser, "_id" | "name" | "role">[]> {
    const docs = await this.collection.find({}, { projection: { nameEnc: 1, role: 1 } }).toArray();
    const users = docs.map(doc => ({
      _id: doc._id.toString(),
      name: this.#cipher.decrypt(doc.nameEnc, "user.name"),
      role: doc.role as Role,
    }));
    if (!search) return users;
    const term = search.toLowerCase();
    return users.filter((u) => u.name.toLowerCase().includes(term) || u.role.includes(term));
  }

  // Participants list: only IDs and names leave this method.
  async findNames(ids: ObjectId[]): Promise<{ _id: string; name: string }[]> {
    const docs = await this.collection
      .find({ _id: { $in: ids } }, { projection: { nameEnc: 1 } })
      .toArray();
    return docs.map((doc) => ({ _id: doc._id.toString(), name: this.#cipher.decrypt(doc.nameEnc, "user.name") }));
  }

  async exists(id: string): Promise<boolean> {
    const _id = BaseRepository.toObjectId(id);
    if (!_id) return false;
    return (await this.collection.findOne({ _id }, { projection: { _id: 1 } })) !== null;
  }
}

// One shared instance, built from the keys loaded in config.ts.
export const userRepository = new UserRepository(new FieldCipher(config.piiKey, config.emailIndexKey));

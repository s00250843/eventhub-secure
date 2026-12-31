import { createCipheriv, createDecipheriv, createHmac, KeyObject, randomBytes } from "crypto";
import { wipe } from "./memory";

// Encrypts personal data (PII) before it is stored in MongoDB.
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const VERSION = "v1";

export class FieldCipher {
  // #private: the keys can't be read or replaced from outside this class.
  readonly #encryptionKey: KeyObject;
  readonly #indexKey: KeyObject;

  constructor(encryptionKey: KeyObject, indexKey: KeyObject) {
    if (encryptionKey.symmetricKeySize !== 32 || indexKey.symmetricKeySize !== 32) {
      throw new Error("FieldCipher needs two 256-bit keys");
    }
    this.#encryptionKey = encryptionKey;
    this.#indexKey = indexKey;
  }

  encrypt(plaintext: string, field: string): string {
    const iv = randomBytes(IV_BYTES);
    const data = Buffer.from(plaintext, "utf8");
    const cipher = createCipheriv(ALGORITHM, this.#encryptionKey, iv);
    cipher.setAAD(Buffer.from(field, "utf8"));
    const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
    const tag = cipher.getAuthTag();
    wipe(data);
    return [VERSION, iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(":");
  }

  decrypt(stored: string, field: string): string {
    const parts = stored.split(":");
    if (parts.length !== 4 || parts[0] !== VERSION) {
      throw new Error("Unrecognised encrypted value");
    }
    const [, iv, tag, ciphertext] = parts.map((part) => Buffer.from(part, "base64"));
    // authTagLength pins the full 16-byte tag, so a shortened (forged) tag is rejected.
    const decipher = createDecipheriv(ALGORITHM, this.#encryptionKey, iv, { authTagLength: 16 });
    decipher.setAAD(Buffer.from(field, "utf8"));
    decipher.setAuthTag(tag);
    // final() throws if the tag doesn't match, i.e. the data was tampered with.
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const text = plain.toString("utf8");
    wipe(plain);
    return text;
  }

  // A "blind index": HMAC-SHA256 of the normalised email. The same email always gives the same
  // value, so we can look users up and check for duplicates without storing the email in
  // plaintext. Unlike a plain hash, it can't be brute-forced without the secret key.
  blindIndex(email: string): string {
    return createHmac("sha256", this.#indexKey).update(email.trim().toLowerCase()).digest("hex");
  }
}

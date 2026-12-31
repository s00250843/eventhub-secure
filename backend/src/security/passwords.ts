import * as argon2 from "argon2";

// Password hashing with argon2id. [Crypto lecture: salted hashing]
// - argon2id: winner of the Password Hashing Competition; slow and memory-hungry on purpose, so
//   GPU cracking (like John the Ripper in Lab 1) is very expensive. A random salt is added
//   automatically, so two users with the same password get different hashes.
// - Settings are OWASP's recommended minimum: 19 MiB memory, 2 passes, 1 thread. Written out
//   explicitly so they're visible and can be raised later.
const OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export const hashPassword = (password: string): Promise<string> => argon2.hash(password, OPTIONS);

export const verifyPassword = (hash: string, password: string): Promise<boolean> =>
  argon2.verify(hash, password);

// Used when the email doesn't exist, so a failed login takes the same time either way and
// response timing can't reveal which emails have accounts.
let dummyHash: Promise<string> | undefined;
export const burnTime = async (password: string): Promise<void> => {
  dummyHash ??= hashPassword("dummy-password-for-timing");
  await argon2.verify(await dummyHash, password);
};

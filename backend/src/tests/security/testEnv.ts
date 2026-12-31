// Gives each test run fresh throw-away keys, so tests never use real secrets.
import { generateKeyPairSync, randomBytes } from "crypto";
import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.PII_ENCRYPTION_KEY = randomBytes(32).toString("hex");
process.env.EMAIL_INDEX_KEY = randomBytes(32).toString("hex");
process.env.JWT_PRIVATE_KEY = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
process.env.JWT_PUBLIC_KEY = publicKey.export({ type: "spki", format: "pem" }).toString();
process.env.DB_CONN_STRING = "mongodb://placeholder"; // replaced per test file
process.env.AUDIT_LOG_PATH = join(mkdtempSync(join(tmpdir(), "eventhub-audit-")), "audit.log");
process.env.LOG_LEVEL = "silent";
process.env.AUTH_RATE_LIMIT = "200";

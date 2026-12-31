import { createPrivateKey, createPublicKey, createSecretKey, KeyObject } from "crypto";
import dotenv from "dotenv";
import { wipe } from "./security/memory";

// Reads backend/.env for local dev, or the project-root .env made by scripts/generate-keys.sh.
dotenv.config({ path: [".env", "../.env"], quiet: true });

// All secrets are read once here, turned into KeyObjects, then removed from process.env so they
// don't sit around in the environment (or get printed by a careless console.log(process.env)).
// The app refuses to start if a secret is missing: there are no fallback/default secrets.

const takeSecret = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required secret: ${name}`);
  }
  delete process.env[name];
  return value;
};

// A 256-bit key given as 64 hex characters, e.g. from `openssl rand -hex 32`.
const loadSymmetricKey = (name: string): KeyObject => {
  const raw = Buffer.from(takeSecret(name), "hex");
  if (raw.length !== 32) {
    wipe(raw);
    throw new Error(`${name} must be 32 bytes (64 hex characters)`);
  }
  const key = createSecretKey(raw); // KeyObject keeps its own copy outside the JS heap
  wipe(raw);
  return key;
};

// PEM keys are stored in env with "\n" escaped, so they fit on one line.
const loadPem = (name: string): string => takeSecret(name).replace(/\\n/g, "\n");

export interface AppConfig {
  readonly port: number;
  readonly production: boolean;
  readonly dbConnString: string;
  readonly dbName: string;
  readonly corsOrigins: readonly string[];
  readonly piiKey: KeyObject;
  readonly emailIndexKey: KeyObject;
  readonly jwtPrivateKey: KeyObject;
  readonly jwtPublicKey: KeyObject;
  readonly auditLogPath: string;
  readonly authRateLimit: number;
}

const list = (value: string | undefined): string[] =>
  (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const loadConfig = (): AppConfig =>
  Object.freeze({
    port: Number(process.env.PORT) || 3000,
    production: process.env.NODE_ENV === "production",
    dbConnString: takeSecret("DB_CONN_STRING"),
    dbName: process.env.DB_NAME || "eventhub",
    corsOrigins: Object.freeze(list(process.env.CORS_ORIGINS || "http://localhost:4200")),
    // Separate keys for separate jobs, so one leaking doesn't break the others.
    piiKey: loadSymmetricKey("PII_ENCRYPTION_KEY"),
    emailIndexKey: loadSymmetricKey("EMAIL_INDEX_KEY"),
    jwtPrivateKey: createPrivateKey(loadPem("JWT_PRIVATE_KEY")),
    jwtPublicKey: createPublicKey(loadPem("JWT_PUBLIC_KEY")),
    auditLogPath: process.env.AUDIT_LOG_PATH || "logs/audit.log",
    authRateLimit: Number(process.env.AUTH_RATE_LIMIT) || 10,
  });

// Frozen so no code can swap a key or setting at runtime. [Reflection / prototype tampering]
export const config: AppConfig = loadConfig();

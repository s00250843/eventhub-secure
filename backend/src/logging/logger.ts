import { appendFileSync, mkdirSync } from "fs";
import { dirname } from "path";
import pino from "pino";
import { config } from "../config";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  redact: {
    paths: [
      "password",
      "*.password",
      "hashedPassword",
      "*.hashedPassword",
      "token",
      "*.token",
      "accessToken",
      "*.accessToken",
      "req.headers.authorization",
      "headers.authorization",
      "email",
      "*.email",
      "name",
      "*.name",
      "dob",
      "*.dob",
    ],
    censor: "[REDACTED]",
  },
});

export type AuditEvent =
  | "auth.login.success"
  | "auth.login.failure"
  | "auth.login.locked"
  | "auth.logout"
  | "auth.register"
  | "access.denied"
  | "input.invalid"
  | "user.created"
  | "user.updated"
  | "user.role_changed"
  | "user.deleted"
  | "event.deleted"
  | "event.participant_added"
  | "event.participant_removed";

// Removes characters that could forge a new log line (CR/LF) or confuse a log viewer.
export const sanitiseForLog = (value: unknown): string =>
  String(value).replace(/[\r\n\t\u0000-\u001f\u007f]/g, "_").slice(0, 200);

export type AuditDetails = Record<string, string | number | boolean | undefined>;

export const audit = (event: AuditEvent, details: AuditDetails = {}): void => {
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(details)) {
    if (value === undefined) continue;
    clean[key] = typeof value === "string" ? sanitiseForLog(value) : value;
  }

  const entry = JSON.stringify({ time: new Date().toISOString(), event, ...clean });

  try {
    mkdirSync(dirname(config.auditLogPath), { recursive: true });
    appendFileSync(config.auditLogPath, entry + "\n", { mode: 0o600 });
  } catch (error) {
    logger.error({ err: error }, "Could not write audit log");
  }

  // Also send to the normal log stream, so a SIEM/monitoring tool can alert on it.
  logger.info({ audit: event, ...clean }, "audit");
};

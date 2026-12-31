// Security tests for the API, run against a real (in-memory) MongoDB.
import request from "supertest";
import { sign } from "jsonwebtoken";
import type { Application } from "express";
import { startApp, makeUser } from "./helpers";

let app: Application;
let stop: () => Promise<void>;
let users: Awaited<ReturnType<typeof startApp>>["userRepository"];
let rawUsers: () => Promise<Record<string, unknown>[]>;
let attendee: Awaited<ReturnType<typeof makeUser>>;
let attendee2: Awaited<ReturnType<typeof makeUser>>;
let organiser: Awaited<ReturnType<typeof makeUser>>;
let organiser2: Awaited<ReturnType<typeof makeUser>>;
let admin: Awaited<ReturnType<typeof makeUser>>;
let eventId: string;

beforeAll(async () => {
  const started = await startApp();
  app = started.app;
  stop = started.stop;
  users = started.userRepository;
  rawUsers = async () => (await started.db.collections.users!.find({}).toArray()) as Record<string, unknown>[];
  attendee = await makeUser(app, users, "attendee", "attendee@test.ie");
  attendee2 = await makeUser(app, users, "attendee", "attendee2@test.ie");
  organiser = await makeUser(app, users, "organiser", "organiser@test.ie");
  organiser2 = await makeUser(app, users, "organiser", "organiser2@test.ie");
  admin = await makeUser(app, users, "admin", "admin@test.ie");

  const res = await request(app)
    .post("/events")
    .set("Authorization", organiser.token)
    .send({ name: "Gig", description: "A gig", location: "Galway", date: "2027-01-01", maxCapacity: 2 })
    .expect(201);
  eventId = res.header.location;
});

afterAll(async () => stop());

describe("TH1: /users needs a login and ownership", () => {
  it("rejects listing users with no token", () => request(app).get("/users").expect(401));
  it("rejects an attendee listing users", () => request(app).get("/users").set("Authorization", attendee.token).expect(403));
  it("lets an organiser list users, without password hashes", async () => {
    const res = await request(app).get("/users").set("Authorization", organiser.token).expect(200);
    expect(res.body.length).toBe(5);
    for (const user of res.body) expect(Object.keys(user).sort()).toEqual(["_id", "name", "role"]);
    expect(JSON.stringify(res.body)).not.toMatch(/hashedPassword|\$argon2/);
  });
  it("stops a user reading someone else's record", () =>
    request(app).get(`/users/${attendee2.id}`).set("Authorization", attendee.token).expect(403));
  it("lets a user read their own (decrypted) record", async () => {
    const res = await request(app).get(`/users/${attendee.id}`).set("Authorization", attendee.token).expect(200);
    expect(res.body.email).toBe("attendee@test.ie");
  });
});

describe("TH2: only admins create users with a role", () => {
  const body = { name: "Eve", dob: "2000-01-01", email: "eve@test.ie", role: "admin", password: "Str0ng-pass" };
  it("rejects anonymous admin creation", () => request(app).post("/users").send(body).expect(401));
  it("rejects an organiser creating an admin", () =>
    request(app).post("/users").set("Authorization", organiser.token).send(body).expect(403));
  it("ignores role on public sign-up (extra field rejected)", () =>
    request(app).post("/auth/register").send({ ...body, email: "eve2@test.ie" }).expect(400));
  it("lets an admin create a user", () => request(app).post("/users").set("Authorization", admin.token).send(body).expect(201));
});

describe("TH2: no mass assignment or self-promotion", () => {
  it("rejects writing hashedPassword directly", () =>
    request(app).put(`/users/${attendee.id}`).set("Authorization", attendee.token).send({ hashedPassword: "x" }).expect(400));
  it("rejects an attendee making themselves admin", () =>
    request(app).put(`/users/${attendee.id}`).set("Authorization", attendee.token).send({ role: "admin" }).expect(403));
  it("rejects editing another user's record", () =>
    request(app).put(`/users/${attendee2.id}`).set("Authorization", attendee.token).send({ name: "x" }).expect(403));
  it("rejects overwriting an event's owner", () =>
    request(app).put(`/events/${eventId}`).set("Authorization", organiser.token).send({ createdBy: attendee.id }).expect(400));
  it("lets an admin change a role", () =>
    request(app).put(`/users/${attendee2.id}`).set("Authorization", admin.token).send({ role: "organiser" }).expect(200));
});

describe("TH2: only admins delete users", () => {
  it("rejects a normal user deleting someone", () =>
    request(app).delete(`/users/${attendee2.id}`).set("Authorization", attendee.token).expect(403));
});

describe("TH3: NoSQL and prototype-pollution injection", () => {
  it("rejects an operator object as the email", () =>
    request(app).post("/auth").send({ email: { $ne: null }, password: "x" }).expect(400));
  it("rejects an operator in the query string", () =>
    request(app).get("/users?search[$ne]=x").set("Authorization", admin.token).expect(400));
  it("rejects __proto__ keys", () =>
    request(app)
      .put(`/users/${attendee.id}`)
      .set("Authorization", attendee.token)
      .set("Content-Type", "application/json")
      .send('{"name":"ok","__proto__":{"role":"admin"}}')
      .expect(400));
  it("rejects javascript: image URLs", () =>
    request(app)
      .put(`/events/${eventId}`)
      .set("Authorization", organiser.token)
      .send({ imageUrl: "javascript:alert(1)" })
      .expect(400));
});

describe("TH3: search text is literal, not a regex", () => {
  it("doesn't treat (a+)+$ as a pattern", async () => {
    const res = await request(app).get("/events?search=(a%2B)%2B%24").expect(200);
    expect(res.body).toEqual([]);
  });
  it("rejects over-long searches", () => request(app).get(`/events?search=${"a".repeat(51)}`).expect(400));
});

describe("TH1: participants are owner-only and leak nothing", () => {
  it("rejects anonymous access to the participant list", () =>
    request(app).get(`/events/${eventId}/participants`).expect(401));
  it("rejects a different organiser adding participants", () =>
    request(app)
      .post(`/events/${eventId}/participants`)
      .set("Authorization", organiser2.token)
      .send({ userId: attendee.id })
      .expect(403));
  it("lets the owner add a participant and see only id + name", async () => {
    await request(app)
      .post(`/events/${eventId}/participants`)
      .set("Authorization", organiser.token)
      .send({ userId: attendee.id })
      .expect(200);
    const res = await request(app).get(`/events/${eventId}/participants`).set("Authorization", organiser.token).expect(200);
    expect(res.body.participants).toEqual([{ _id: attendee.id, name: "attendee user" }]);
  });
  it("public event view shows a count, not who is going", async () => {
    const res = await request(app).get(`/events/${eventId}`).expect(200);
    expect(res.body.participants).toBeUndefined();
    expect(res.body.participantCount).toBe(1);
  });
  it("won't add the same person twice", () =>
    request(app)
      .post(`/events/${eventId}/participants`)
      .set("Authorization", organiser.token)
      .send({ userId: attendee.id })
      .expect(409));
});

describe("TH4: PII is encrypted at rest", () => {
  it("stores no plaintext name, email or DOB", async () => {
    const stored = JSON.stringify(await rawUsers());
    expect(stored).not.toContain("attendee@test.ie");
    expect(stored).not.toContain("attendee user");
    expect(stored).not.toContain("1995-05-05");
    expect(stored).toMatch(/"emailEnc":"v1:/);
  });
  it("detects tampering with stored ciphertext", async () => {
    const { FieldCipher } = await import("../../security/fieldCipher");
    const { config } = await import("../../config");
    const cipher = new FieldCipher(config.piiKey, config.emailIndexKey);
    const stored = cipher.encrypt("Tadhg", "user.name");
    const parts = stored.split(":");
    const ct = Buffer.from(parts[3], "base64");
    ct[0] ^= 1; // flip one bit
    parts[3] = ct.toString("base64");
    expect(() => cipher.decrypt(parts.join(":"), "user.name")).toThrow();
    // Moving a value into another field is detected too (field name is authenticated).
    expect(() => cipher.decrypt(stored, "user.email")).toThrow();
  });
  it("uses a fresh IV every time", async () => {
    const { FieldCipher } = await import("../../security/fieldCipher");
    const { config } = await import("../../config");
    const cipher = new FieldCipher(config.piiKey, config.emailIndexKey);
    expect(cipher.encrypt("same", "f")).not.toBe(cipher.encrypt("same", "f"));
  });
});

describe("TH5: login tokens", () => {
  it("rejects a token signed with the old default secret", async () => {
    const forged = sign({ userId: admin.id, role: "admin" }, "not very secret");
    await request(app).get("/users").set("Authorization", `Bearer ${forged}`).expect(401);
  });
  it("rejects an unsigned alg:none token", async () => {
    const forged = sign({ userId: admin.id, role: "admin" }, "", { algorithm: "none" });
    await request(app).get("/users").set("Authorization", `Bearer ${forged}`).expect(401);
  });
  it("carries no email or name", () => {
    const payload = JSON.parse(Buffer.from(attendee.token.split(".")[1], "base64url").toString());
    expect(payload.email).toBeUndefined();
    expect(payload.name).toBeUndefined();
    expect(payload.exp - payload.iat).toBe(15 * 60);
  });
  it("stops working after logout", async () => {
    const user = await makeUser(app, users, "attendee", "logout@test.ie");
    await request(app).get(`/users/${user.id}`).set("Authorization", user.token).expect(200);
    await request(app).post("/auth/logout").set("Authorization", user.token).expect(204);
    await request(app).get(`/users/${user.id}`).set("Authorization", user.token).expect(401);
  });
});

describe("TH5: brute force and account enumeration", () => {
  it("locks an account after 5 wrong passwords", async () => {
    const user = await makeUser(app, users, "attendee", "victim@test.ie");
    for (let i = 0; i < 5; i++) {
      await request(app).post("/auth").send({ email: "victim@test.ie", password: "wrong" }).expect(401);
    }
    // Even the right password is refused while locked.
    await request(app).post("/auth").send({ email: "victim@test.ie", password: user.password }).expect(429);
  });
  it("gives the same sign-up reply for new and existing emails", async () => {
    const body = { name: "New", dob: "2000-01-01", password: "Str0ng-pass" };
    const a = await request(app).post("/auth/register").send({ ...body, email: "fresh@test.ie" }).expect(201);
    const b = await request(app).post("/auth/register").send({ ...body, email: "attendee@test.ie" }).expect(201);
    expect(a.body).toEqual(b.body);
  });
  it("blocks common passwords", () =>
    request(app)
      .post("/auth/register")
      .send({ name: "x", dob: "2000-01-01", email: "weak@test.ie", password: "password123" })
      .expect(400));
});

describe("TH6: errors and headers", () => {
  it("doesn't echo internals for malformed JSON", async () => {
    const res = await request(app).post("/auth").set("Content-Type", "application/json").send("{bad").expect(400);
    expect(JSON.stringify(res.body)).not.toMatch(/Unexpected|SyntaxError|at /);
  });
  it("sends security headers and hides Express", async () => {
    const res = await request(app).get("/ping").expect(200);
    expect(res.header["x-powered-by"]).toBeUndefined();
    expect(res.header["strict-transport-security"]).toBeDefined();
    expect(res.header["content-security-policy"]).toBeDefined();
  });
  it("refuses CORS for unknown sites", async () => {
    const res = await request(app).get("/ping").set("Origin", "https://evil.example");
    expect(res.header["access-control-allow-origin"]).toBeUndefined();
  });
  it("rejects oversized bodies", () =>
    request(app).post("/auth").send({ email: "a".repeat(30000), password: "x" }).expect(413));
});

describe("TH7: audit log", () => {
  it("records security events with no secrets", async () => {
    const { readFileSync } = await import("fs");
    const { config } = await import("../../config");
    const lines = readFileSync(config.auditLogPath, "utf8").trim().split("\n");
    const text = lines.join("\n");
    expect(text).toContain("auth.login.success");
    expect(text).toContain("auth.login.failure");
    expect(text).toContain("access.denied");
    expect(text).not.toContain("Correct-Horse-9");
    expect(text).not.toContain("attendee@test.ie");
    for (const line of lines) expect(JSON.parse(line).event).toBeTruthy();
  });
  it("strips newlines so fake log lines can't be injected", async () => {
    const { sanitiseForLog } = await import("../../logging/logger");
    expect(sanitiseForLog("bob\n{\"event\":\"auth.login.success\"}")).not.toContain("\n");
  });
});

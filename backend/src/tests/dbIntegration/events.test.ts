import request from "supertest";
import { app } from "../../index";

describe("Event API", () => {
  let eventId: string;
  let userId: string;
  const newEvent = {
    name: "Tech Conference 2025",
    description:
      "Annual technology conference featuring the latest innovations",
    location: "Dublin Convention Centre",
    date: "2025-12-15T10:00:00Z",
    maxCapacity: 50
  };

  const newUser = {
    name: "Test User",
    dob: "1990-01-01",
    role: "attendee"
  };

  test("should create an event and return Location header", async () => {
    const res = await request(app).post("/events").send(newEvent).expect(201);

    const location = res.header["location"];

    eventId = location;
    expect(eventId).toBeDefined();
  });

  test("should create a user for participant tests", async () => {
    const res = await request(app).post("/users").send(newUser).expect(201);

    const location = res.header["location"];
    userId = location;
    expect(userId).toBeDefined();
  });

  test("should add a participant to an event", async () => {
    const res = await request(app)
      .post(`/events/${eventId}/participants`)
      .send({ userId })
      .expect(200);

    expect(res.body.message).toContain("added to event");
  });

  test("should not add the same participant twice", async () => {
    await request(app)
      .post(`/events/${eventId}/participants`)
      .send({ userId })
      .expect(400);
  });

  test("should get participants for an event", async () => {
    const res = await request(app)
      .get(`/events/${eventId}/participants`)
      .expect(200);

    expect(res.body.participants).toBeDefined();
    expect(res.body.participants.length).toBe(1);
  });

  test("should remove a participant from an event", async () => {
    const res = await request(app)
      .delete(`/events/${eventId}/participants/${userId}`)
      .expect(200);

    expect(res.body.message).toContain("removed from event");
  });

  test("should return 400 when userId is missing from request body", async () => {
    await request(app)
      .post(`/events/${eventId}/participants`)
      .send({})
      .expect(400);
  });

  test("should return 404 when adding non-existent user to event", async () => {
    await request(app)
      .post(`/events/${eventId}/participants`)
      .send({ userId: "507f1f77bcf86cd799439011" })
      .expect(404);
  });
});

beforeAll(async () => {
  console.log("Running before all");
});

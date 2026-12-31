import { createEventSchema, updateEventSchema } from "../../models/events";

// For transparency most of these tests were creating using AI

const validEvent = {
  name: "Tech Conference 2025",
  description: "Annual technology conference featuring the latest innovations",
  location: "Dublin Convention Centre",
  date: "2025-12-15T10:00:00Z",
};

describe("Create Event Schema Validation", () => {
  describe("Name Validation", () => {
    it("should pass for valid names", () => {
      const validNames = [
        "Tech Conference",
        "Workshop 2025",
        "A",
        "Very Long Event Name With Multiple Words And Numbers 12345",
      ];

      validNames.forEach((name) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, name }),
        ).not.toThrow();
      });
    });

    it("should fail for invalid names", () => {
      const invalidNames = [
        "", // empty string
        "   ", // whitespace only
      ];

      invalidNames.forEach((name) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, name }),
        ).toThrow();
      });
    });

    it("should fail when name is missing", () => {
      const { name, ...eventWithoutName } = validEvent;
      expect(() => createEventSchema.parse(eventWithoutName)).toThrow();
    });
  });

  describe("Description Validation", () => {
    it("should pass for valid descriptions", () => {
      const validDescriptions = [
        "Short description",
        "A very long description with multiple sentences. This event will cover many topics including technology, innovation, and networking. Join us for an amazing experience!",
        "Description with special characters: @#$%^&*()",
      ];

      validDescriptions.forEach((description) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, description }),
        ).not.toThrow();
      });
    });

    it("should fail for invalid descriptions", () => {
      const invalidDescriptions = [
        "", // empty string
        "   ", // whitespace only
      ];

      invalidDescriptions.forEach((description) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, description }),
        ).toThrow();
      });
    });

    it("should fail when description is missing", () => {
      const { description, ...eventWithoutDescription } = validEvent;
      expect(() => createEventSchema.parse(eventWithoutDescription)).toThrow();
    });
  });

  describe("Location Validation", () => {
    it("should pass for valid locations", () => {
      const validLocations = [
        "Dublin",
        "Online",
        "123 Main Street, Dublin, Ireland",
        "Convention Centre Room A-101",
      ];

      validLocations.forEach((location) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, location }),
        ).not.toThrow();
      });
    });

    it("should fail for invalid locations", () => {
      const invalidLocations = [
        "", // empty string
        "   ", // whitespace only
      ];

      invalidLocations.forEach((location) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, location }),
        ).toThrow();
      });
    });

    it("should fail when location is missing", () => {
      const { location, ...eventWithoutLocation } = validEvent;
      expect(() => createEventSchema.parse(eventWithoutLocation)).toThrow();
    });
  });

  describe("Date Validation", () => {
    it("should pass for valid dates", () => {
      const validDates = [
        "2025-12-15T10:00:00Z",
        "2025/12/15",
        "2025-01-01",
        "1970-01-01T00:00:00Z",
        new Date("2025-12-15"),
      ];

      validDates.forEach((date) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, date }),
        ).not.toThrow();
      });
    });

    it("should fail for invalid dates", () => {
      const invalidDates = [
        "not a date",
        "abcd-ef-gh",
        "invalid date string",
        "",
      ];

      invalidDates.forEach((date) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, date }),
        ).toThrow();
      });
    });

    it("should fail when date is missing", () => {
      const { date, ...eventWithoutDate } = validEvent;
      expect(() => createEventSchema.parse(eventWithoutDate)).toThrow();
    });
  });

  describe("Max Capacity Validation", () => {
    it("should pass for valid max capacities", () => {
      const validCapacities = [1, 10, 50, 100, 1000, 100000]; // capped at 100000

      validCapacities.forEach((maxCapacity) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, maxCapacity }),
        ).not.toThrow();
      });
    });

    it("should pass when max capacity is not provided", () => {
      expect(() => createEventSchema.parse(validEvent)).not.toThrow();
    });

    it("should fail for invalid max capacities", () => {
      const invalidCapacities = [
        0, // zero
        -1, // negative
        -100, // negative
      ];

      invalidCapacities.forEach((maxCapacity) => {
        expect(() =>
          createEventSchema.parse({ ...validEvent, maxCapacity }),
        ).toThrow();
      });
    });

    it("should fail for non-numeric max capacities", () => {
      expect(() =>
        createEventSchema.parse({ ...validEvent, maxCapacity: "fifty" }),
      ).toThrow();
    });
  });

  describe("Unknown Fields Validation", () => {
    // Changed for SSD: the schema is now strict, so unknown fields (e.g. createdBy) are rejected.
    it("should fail with extra fields (strict)", () => {
      expect(() =>
        createEventSchema.parse({
          ...validEvent,
          createdBy: "someone-else",
        }),
      ).toThrow();
    });
  });

  describe("Complete Event Validation", () => {
    it("should pass for valid complete event", () => {
      const completeEvent = {
        name: "Tech Summit 2025",
        description: "Annual tech summit",
        location: "Dublin",
        date: "2025-11-20T09:00:00Z",
        maxCapacity: 200,
      };

      expect(() => createEventSchema.parse(completeEvent)).not.toThrow();
    });

    it("should pass for minimal valid event (without optional fields)", () => {
      const minimalEvent = {
        name: "Minimal Event",
        description: "A minimal event",
        location: "Online",
        date: "2025-10-10",
      };

      expect(() => createEventSchema.parse(minimalEvent)).not.toThrow();
    });
  });
});

describe("Update Event Schema Validation", () => {
  describe("Partial Updates", () => {
    it("should pass for updating only name", () => {
      expect(() =>
        updateEventSchema.parse({ name: "Updated Event Name" }),
      ).not.toThrow();
    });

    it("should pass for updating only description", () => {
      expect(() =>
        updateEventSchema.parse({ description: "Updated description" }),
      ).not.toThrow();
    });

    it("should pass for updating only location", () => {
      expect(() =>
        updateEventSchema.parse({ location: "New Location" }),
      ).not.toThrow();
    });

    it("should pass for updating only date", () => {
      expect(() =>
        updateEventSchema.parse({ date: "2026-01-01T10:00:00Z" }),
      ).not.toThrow();
    });

    it("should pass for updating only maxCapacity", () => {
      expect(() => updateEventSchema.parse({ maxCapacity: 75 })).not.toThrow();
    });

    it("should pass for updating multiple fields", () => {
      expect(() =>
        updateEventSchema.parse({
          name: "Updated Name",
          location: "Updated Location",
          maxCapacity: 150,
        }),
      ).not.toThrow();
    });

    // Changed for SSD: an update must change at least one field.
    it("should fail for empty object (no updates)", () => {
      expect(() => updateEventSchema.parse({})).toThrow();
    });
  });

  describe("Field Validation in Updates", () => {
    it("should fail for invalid name in update", () => {
      expect(() => updateEventSchema.parse({ name: "" })).toThrow();
      expect(() => updateEventSchema.parse({ name: "   " })).toThrow();
    });

    it("should fail for invalid description in update", () => {
      expect(() => updateEventSchema.parse({ description: "" })).toThrow();
      expect(() => updateEventSchema.parse({ description: "   " })).toThrow();
    });

    it("should fail for invalid location in update", () => {
      expect(() => updateEventSchema.parse({ location: "" })).toThrow();
      expect(() => updateEventSchema.parse({ location: "   " })).toThrow();
    });

    it("should fail for invalid date in update", () => {
      expect(() => updateEventSchema.parse({ date: "invalid-date" })).toThrow();
      expect(() => updateEventSchema.parse({ date: "not a date" })).toThrow();
    });

    it("should fail for invalid maxCapacity in update", () => {
      expect(() => updateEventSchema.parse({ maxCapacity: 0 })).toThrow();
      expect(() => updateEventSchema.parse({ maxCapacity: -5 })).toThrow();
      expect(() => updateEventSchema.parse({ maxCapacity: -100 })).toThrow();
    });
  });

  describe("Strict Mode Validation", () => {
    it("should fail for unknown fields (strict mode)", () => {
      expect(() =>
        updateEventSchema.parse({
          name: "Valid Name",
          unknownField: "should not be allowed",
        }),
      ).toThrow();
    });

    it("should fail for multiple unknown fields", () => {
      expect(() =>
        updateEventSchema.parse({
          name: "Valid Name",
          field1: "unknown",
          field2: "unknown",
        }),
      ).toThrow();
    });
  });

  describe("Valid Complete Updates", () => {
    it("should pass for updating all fields", () => {
      const fullUpdate = {
        name: "Completely Updated Event",
        description: "New description for the event",
        location: "New Venue",
        date: "2026-06-15T14:00:00Z",
        maxCapacity: 300,
      };

      expect(() => updateEventSchema.parse(fullUpdate)).not.toThrow();
    });
  });
});

import { describe, expect, it } from "vitest";
import { validateBookingCreation } from "./bookingValidation";

describe("booking creation validation", () => {
  it("accepts a complete booking", () => {
    expect(validateBookingCreation({ service: "Plumber", address: "Village road", district: "Ranchi", date: "2026-12-20" })).toBe("");
  });

  it("rejects missing service, address or date", () => {
    expect(validateBookingCreation({ address: "Road", district: "Ranchi", date: "2026-12-20" })).toBe("Select a service.");
    expect(validateBookingCreation({ service: "Plumber", district: "Ranchi", date: "2026-12-20" })).toBe("Enter the full service address.");
  });
});

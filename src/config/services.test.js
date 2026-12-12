import { describe, expect, it } from "vitest";
import { CONSTRUCTION_SERVICES, SERVICE_CATEGORIES } from "./services";

describe("marketplace configuration", () => {
  it("provides the expected core categories", () => {
    expect(SERVICE_CATEGORIES).toHaveLength(10);
    expect(SERVICE_CATEGORIES.map((category) => category.slug)).toContain("pandit");
    expect(SERVICE_CATEGORIES.map((category) => category.slug)).toContain("construction");
  });

  it("provides construction enquiry categories", () => {
    expect(CONSTRUCTION_SERVICES).toContain("House construction");
    expect(CONSTRUCTION_SERVICES).toContain("Rajmistri");
  });
});

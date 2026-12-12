import { describe, expect, it } from "vitest";
import { validateCategoryInput, validateServiceInput } from "./services.validation";

describe("marketplace service validation", () => {
  it("creates normalized category slugs", () => {
    expect(validateCategoryInput({ name: "AC & Appliance", slug: "AC & Appliance" })).toBe("");
  });

  it("rejects category names without a value", () => {
    expect(validateCategoryInput({ name: "", slug: "" })).toBe("Category name is required.");
  });

  it("requires service name, category and slug", () => {
    expect(validateServiceInput({ name: "", categoryId: "", slug: "" })).toBe("Service name is required.");
  });
});

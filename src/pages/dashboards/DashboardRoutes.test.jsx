import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));

describe("Phase 5 dashboard route configuration", () => {
  it("defines all required role dashboard routes", () => {
    const app = readFileSync(resolve(dir, "../../App.jsx"), "utf8");
    for (const route of [
      "/dashboard/customer",
      "/dashboard/worker",
      "/dashboard/contractor",
      "/dashboard/pandit",
      "/dashboard/admin",
      "/dashboard/super-admin",
      "/dashboard/support",
      "/dashboard/finance",
      "/dashboard/content",
    ]) {
      expect(app).toContain(route);
    }
  });
});

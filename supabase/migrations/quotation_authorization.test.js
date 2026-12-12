import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationDir = dirname(fileURLToPath(import.meta.url));
const latestMigration = readFileSync(
  resolve(migrationDir, "20261206000300_security_authorization_hardening.sql"),
  "utf8",
);

describe("quotation authorization migration", () => {
  it("rejects mismatched or null provider assignments", () => {
    expect(latestMigration).toContain("if b.provider_id is distinct from actor then");
    expect(latestMigration).toContain("if b.provider_id is null then");
  });

  it("requires an active approved provider for provider submissions", () => {
    expect(latestMigration).toContain("public.is_active_provider(actor)");
  });

  it("requires a valid inspection pricing type", () => {
    expect(latestMigration).toContain("if b.pricing_type <> 'INSPECTION' then");
  });
});

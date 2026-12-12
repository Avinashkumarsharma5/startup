import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const migration = readFileSync(resolve(dir, "20261212000200_phase3_marketplace_foundation.sql"), "utf8");

describe("Phase 3 marketplace migration guards", () => {
  it("creates dynamic service categories and pricing", () => {
    expect(migration).toContain("create table if not exists public.service_categories");
    expect(migration).toContain("create table if not exists public.service_pricing_rules");
  });

  it("protects team invitations and verification history", () => {
    expect(migration).toContain("respond_contractor_team_invitation");
    expect(migration).toContain("provider_verification_history");
  });

  it("requires approved provider search and database-backed service matching", () => {
    expect(migration).toContain("v.verification_status='APPROVED'");
    expect(migration).toContain("from public.provider_services ps");
  });
});

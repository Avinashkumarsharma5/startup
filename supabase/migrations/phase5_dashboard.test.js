import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const migration = readFileSync(resolve(dir, "20261212000500_phase5_dashboard_foundation.sql"), "utf8");

describe("Phase 5 dashboard migration guards", () => {
  it("adds support, finance and content server guards", () => {
    expect(migration).toContain("is_support_agent");
    expect(migration).toContain("is_finance_user");
    expect(migration).toContain("is_content_manager");
  });
  it("creates role dashboard and audit foundations", () => {
    expect(migration).toContain("role_dashboard_stats");
    expect(migration).toContain("dashboard_audit_logs");
  });
  it("protects support ticket operations", () => {
    expect(migration).toContain("reply_support_ticket");
    expect(migration).toContain("update_support_ticket_status");
  });
});

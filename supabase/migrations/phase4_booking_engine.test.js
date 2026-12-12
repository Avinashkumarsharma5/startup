import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const migration = readFileSync(resolve(dir, "20261212000300_phase4_booking_engine.sql"), "utf8");

describe("Phase 4 booking engine migration guards", () => {
  it("adds status history and assignment logs", () => {
    expect(migration).toContain("create table if not exists public.booking_status_history");
    expect(migration).toContain("create table if not exists public.booking_assignment_logs");
  });

  it("provides atomic accept, reject and expire operations", () => {
    expect(migration).toContain("accept_booking_assignment");
    expect(migration).toContain("reject_booking_assignment");
    expect(migration).toContain("expire_booking_assignment_offers");
  });

  it("adds reschedule, cancellation and quotation revisions", () => {
    expect(migration).toContain("booking_reschedule_requests");
    expect(migration).toContain("booking_cancellation_requests");
    expect(migration).toContain("revise_booking_quotation");
  });
});

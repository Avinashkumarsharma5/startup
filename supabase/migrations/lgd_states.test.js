import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const migration = readFileSync(resolve(dir, "20261214000100_seed_lgd_states.sql"), "utf8");
const jharkhandMigration = readFileSync(resolve(dir, "20261203000100_jharkhand_location_hierarchy.sql"), "utf8");

describe("LGD state seed migration", () => {
  it("includes all 36 states and union territories", () => {
    expect([...migration.matchAll(/\('IN-(?:LGD-S-\d+|JH)'/g)]).toHaveLength(36);
  });

  it("supports locations schemas with or without optional slug and sort order columns", () => {
    expect(migration).toContain("if has_slug and has_sort_order then");
    expect(migration).toContain("elsif has_slug then");
    expect(migration).toContain("elsif has_sort_order then");
    expect(migration).toContain("on conflict do nothing");
  });

  it("keeps all 24 seeded Jharkhand districts", () => {
    expect([...jharkhandMigration.matchAll(/\('IN-JH-[^']+'/g)]).toHaveLength(24);
    expect([...migration.matchAll(/\('IN-JH-[^']+'/g)]).toHaveLength(24);
  });
});

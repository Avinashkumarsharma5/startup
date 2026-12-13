import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const migration = readFileSync(resolve(dir, "20261214000100_seed_lgd_states.sql"), "utf8");

describe("LGD state seed migration", () => {
  it("includes the 36 official state and union territory LGD codes", () => {
    expect([...migration.matchAll(/\('IN-LGD-S-/g)]).toHaveLength(36);
  });

  it("supports locations schemas with or without optional slug and sort order columns", () => {
    expect(migration).toContain("if has_slug and has_sort_order then");
    expect(migration).toContain("elsif has_slug then");
    expect(migration).toContain("on conflict do nothing");
  });
});

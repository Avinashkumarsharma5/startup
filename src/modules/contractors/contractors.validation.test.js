import { describe, expect, it } from "vitest";
import { validateContractorTeam } from "./contractors.validation";

describe("contractor team validation", () => {
  it("requires team name, type and positive capacity", () => {
    expect(validateContractorTeam({ name: "", teamType: "SMALL_TEAM", capacity: 2 })).toBe("Team name is required.");
    expect(validateContractorTeam({ name: "Team A", teamType: "SMALL_TEAM", capacity: 0 })).toBe("Team capacity is invalid.");
  });

  it("accepts a valid team", () => {
    expect(validateContractorTeam({ name: "Team A", teamType: "SMALL_TEAM", capacity: 4 })).toBe("");
  });
});

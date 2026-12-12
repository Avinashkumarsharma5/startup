import { describe, expect, it } from "vitest";
import {
  ROLE,
  getRoleFromProfile,
  isAdminRole,
  isCustomerRole,
  isVendorRole,
  normalizeRole,
} from "./roleAccess";

describe("role access helpers", () => {
  it("normalizes role values safely", () => {
    expect(normalizeRole(" super_admin ")).toBe(ROLE.SUPER_ADMIN);
    expect(normalizeRole(null)).toBe("");
  });

  it("falls back to UNKNOWN for a missing profile role", () => {
    expect(getRoleFromProfile(null)).toBe("UNKNOWN");
  });

  it("matches supported role groups", () => {
    expect(isAdminRole(ROLE.ADMIN)).toBe(true);
    expect(isAdminRole(ROLE.STAFF)).toBe(true);
    expect(isVendorRole(ROLE.PANDIT)).toBe(true);
    expect(isCustomerRole(ROLE.CUSTOMER)).toBe(true);
    expect(ROLE.SUPPORT).toBe("SUPPORT");
    expect(ROLE.FINANCE).toBe("FINANCE");
    expect(ROLE.CONTENT_MANAGER).toBe("CONTENT_MANAGER");
  });
});

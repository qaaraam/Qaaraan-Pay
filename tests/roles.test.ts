import { describe, expect, it } from "vitest";
import { ASSIGNABLE_ROLES, PERMISSIONS, can, isStaff } from "@/lib/roles";
import { canChangeRole, canLock } from "@/lib/staff";

describe("roles", () => {
  it("gives ordinary users no staff powers", () => {
    for (const p of PERMISSIONS) expect(can("USER", p)).toBe(false);
    expect(isStaff("USER")).toBe(false);
    expect(can(null, "staff.area")).toBe(false);
  });

  it("lets support see accounts but not change them or read the log", () => {
    expect(can("SUPPORT", "accounts.list")).toBe(true);
    expect(can("SUPPORT", "accounts.lock")).toBe(false);
    expect(can("SUPPORT", "audit.view")).toBe(false);
    expect(can("SUPPORT", "staff.manage")).toBe(false);
  });

  it("lets only the super admin manage staff", () => {
    expect(can("ADMIN", "staff.manage")).toBe(false);
    expect(can("SUPER_ADMIN", "staff.manage")).toBe(true);
  });

  it("never lets anyone hand out super admin from the website", () => {
    expect(ASSIGNABLE_ROLES).not.toContain("SUPER_ADMIN");
  });
});

describe("who may lock or change whom", () => {
  const admin = { id: "a", role: "ADMIN" as const };
  const boss = { id: "s", role: "SUPER_ADMIN" as const };

  it("admins lock users, not other staff", () => {
    expect(canLock(admin, { id: "u", platformRole: "USER" })).toBe(true);
    expect(canLock(admin, { id: "x", platformRole: "SUPPORT" })).toBe(false);
  });

  it("nobody locks themselves or the super admin", () => {
    expect(canLock(boss, { id: "s", platformRole: "SUPER_ADMIN" })).toBe(false);
    expect(canLock(admin, { id: "a", platformRole: "ADMIN" })).toBe(false);
    expect(canLock(boss, { id: "s2", platformRole: "SUPER_ADMIN" })).toBe(false);
  });

  it("the super admin can lock staff and change roles, but not their own", () => {
    expect(canLock(boss, { id: "x", platformRole: "ADMIN" })).toBe(true);
    expect(canChangeRole(boss, { id: "x", platformRole: "USER" })).toBe(true);
    expect(canChangeRole(boss, { id: "s", platformRole: "SUPER_ADMIN" })).toBe(false);
    expect(canChangeRole(admin, { id: "u", platformRole: "USER" })).toBe(false);
  });
});

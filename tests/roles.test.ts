import { describe, expect, it } from "vitest";
import { ASSIGNABLE_ROLES, GRANTABLE, PERMISSIONS, allowed, can, cleanPermissions, isStaff } from "@/lib/roles";
import { canChangeRole, canLock } from "@/lib/staff";

describe("roles", () => {
  it("gives ordinary users no staff powers", () => {
    for (const p of PERMISSIONS) expect(can("USER", p)).toBe(false);
    expect(isStaff({ role: "USER" })).toBe(false);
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

  it("lets admins suspend groups but not remove them, and support only look", () => {
    expect(can("ADMIN", "groups.suspend")).toBe(true);
    expect(can("ADMIN", "groups.remove")).toBe(false);
    expect(can("SUPPORT", "groups.view")).toBe(true);
    expect(can("SUPPORT", "groups.suspend")).toBe(false);
  });

  it("a role made by the super admin does what is ticked, and never manages staff", () => {
    const helper = { role: "CUSTOM" as const, customRole: { name: "Helper", permissions: ["groups.view", "staff.manage"] } };
    expect(isStaff(helper)).toBe(true);
    expect(allowed(helper, "groups.view")).toBe(true);
    expect(allowed(helper, "groups.suspend")).toBe(false);
    expect(allowed(helper, "staff.manage")).toBe(false);
    expect(isStaff({ role: "CUSTOM", customRole: null })).toBe(false);
    expect(GRANTABLE).not.toContain("staff.manage");
    expect(cleanPermissions(["groups.remove", "staff.manage", "nonsense"])).toEqual(["groups.view", "groups.remove"]);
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

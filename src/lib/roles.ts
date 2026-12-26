// Platform roles and what each may do. Group roles (odayga, member) come in phase 2.
// No platform role has any permission that opens group data: balances, names inside
// groups, proof, statements or chat. Staff may see accounts and billing only.

export const PLATFORM_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT", "USER"] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const PERMISSIONS = [
  "staff.area", // open the staff screens
  "accounts.list", // see accounts: email, created, two-step on, locked, role
  "accounts.lock", // lock or unlock an account
  "audit.view", // read the access log
  "staff.manage", // give or remove staff roles
  "notice.send", // send a notification to everyone's phone
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const GRANTS: Record<PlatformRole, readonly Permission[]> = {
  SUPER_ADMIN: ["staff.area", "accounts.list", "accounts.lock", "audit.view", "staff.manage", "notice.send"],
  ADMIN: ["staff.area", "accounts.list", "accounts.lock", "audit.view", "notice.send"],
  SUPPORT: ["staff.area", "accounts.list"],
  USER: [],
};

export function can(role: PlatformRole | null | undefined, permission: Permission): boolean {
  return !!role && GRANTS[role].includes(permission);
}

export function isStaff(role: PlatformRole | null | undefined): boolean {
  return can(role, "staff.area");
}

/** Roles a super admin may give. SUPER_ADMIN is only given by the command-line script. */
export const ASSIGNABLE_ROLES = ["ADMIN", "SUPPORT", "USER"] as const satisfies readonly PlatformRole[];

export const ROLE_LABEL: Record<PlatformRole, string> = {
  SUPER_ADMIN: "Super admin",
  ADMIN: "Admin",
  SUPPORT: "Support",
  USER: "User",
};

// Platform roles and what each may do. Group roles (odayga, member) live on group membership.
// No permission here opens a group's money, proof, statements or chat. Staff see accounts, fees and
// payment status, and only with groups.names the names of groups and their members.

export const PLATFORM_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT", "USER", "CUSTOM"] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const PERMISSIONS = [
  "staff.area", // open the staff screens
  "groups.view", // see groups: code, group head's email, fees paid or not
  "groups.names", // see and search group names and members' names
  "groups.suspend", // suspend a group or a member, and switch them back on
  "groups.remove", // remove a group or a member, and bring them back
  "groups.head", // make a member the group head when the head cannot be reached
  "money.view", // see what Qaaraan Pay was paid: totals, months, each payment
  "accounts.list", // see accounts: email, created, two-step on, locked, role
  "accounts.lock", // lock or unlock an account
  "accounts.delete", // delete an ordinary person's account for good
  "audit.view", // read the access log
  "notice.send", // send a notification to the phones of everyone who turned them on
  "feedback.view", // read what people send from the feedback page
  "staff.manage", // give or remove staff roles, and make new ones
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** What the super admin can tick for a role of their own. Managing staff is never one of them. */
export const GRANTABLE = ["groups.view", "groups.names", "groups.suspend", "groups.remove", "groups.head", "money.view", "accounts.list", "accounts.lock", "accounts.delete", "audit.view", "notice.send", "feedback.view"] as const satisfies readonly Permission[];
export type Grantable = (typeof GRANTABLE)[number];

/** A permission that is no use without another one. */
const NEEDS: Partial<Record<Permission, Permission>> = {
  "groups.names": "groups.view",
  "groups.suspend": "groups.view",
  "groups.remove": "groups.view",
  "groups.head": "groups.view",
  "money.view": "groups.view",
  "accounts.lock": "accounts.list",
  "accounts.delete": "accounts.list",
};

export const PERMISSION_TEXT: Record<Permission, { label: string; help: string }> = {
  "staff.area": { label: "Open the staff dashboard", help: "Every staff role has this." },
  "groups.view": { label: "See groups and who has paid", help: "The group's code, its head's email, and which fees are paid. Never savings, proofs or chat." },
  "groups.names": { label: "See names in groups", help: "The group's name and its members' names, and search by them. Without this, groups show as a code and members as a payment reference." },
  "groups.suspend": { label: "Suspend groups and members", help: "Stops a group or one member opening the app's group pages. Can be switched back on." },
  "groups.remove": { label: "Remove groups and members", help: "Takes a group or one member off. Records are kept, so it can be brought back." },
  "groups.head": { label: "Change the group head", help: "Gives a group to one of its members when the head cannot be reached. Takes 7 days, and the head can stop it." },
  "money.view": { label: "See Qaaraan Pay's money", help: "Totals, each month, and every £10 and £1 paid to us. Never a group's own savings." },
  "accounts.list": { label: "See accounts", help: "Email, role, two-step login and payment status." },
  "accounts.lock": { label: "Lock and unlock accounts", help: "Signs an ordinary user out everywhere and stops them signing in." },
  "accounts.delete": { label: "Delete accounts", help: "Removes an ordinary user's account and personal details for good. It cannot be undone." },
  "audit.view": { label: "Read the access log", help: "Every sign-in, security change and staff action." },
  "notice.send": { label: "Send notices to phones", help: "A short notification to everyone who turned notifications on. Never names or money." },
  "feedback.view": { label: "Read feedback", help: "What people send from the feedback page, with their email so you can answer." },
  "staff.manage": { label: "Give roles and make new ones", help: "Super admin only." },
};

const GRANTS: Record<PlatformRole, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  ADMIN: ["staff.area", "groups.view", "groups.suspend", "money.view", "accounts.list", "accounts.lock", "audit.view", "notice.send", "feedback.view"],
  SUPPORT: ["staff.area", "groups.view", "accounts.list", "feedback.view"],
  USER: [],
  CUSTOM: [], // decided by the role's own ticks: see allowed()
};

/** What a built-in role may do. For a signed-in person use allowed(), which also knows roles the super admin made. */
export function can(role: PlatformRole | null | undefined, permission: Permission): boolean {
  return !!role && GRANTS[role].includes(permission);
}

export type RoleHolder = { role: PlatformRole; customRole?: { name: string; permissions: string[] } | null };

export function allowed(who: RoleHolder | null | undefined, permission: Permission): boolean {
  if (!who) return false;
  if (who.role !== "CUSTOM") return can(who.role, permission);
  if (!who.customRole) return false;
  if (permission === "staff.area") return true;
  // Checked against GRANTABLE too, so nothing written in the database can hand out staff.manage.
  return (GRANTABLE as readonly string[]).includes(permission) && who.customRole.permissions.includes(permission);
}

export function isStaff(who: RoleHolder | null | undefined): boolean {
  return allowed(who, "staff.area");
}

/** Keeps only real, grantable permissions and adds the ones they need. */
export function cleanPermissions(ticked: readonly string[]): Grantable[] {
  const want = new Set<string>(ticked);
  for (const p of ticked) {
    const need = NEEDS[p as Permission];
    if (need) want.add(need);
  }
  return GRANTABLE.filter((p) => want.has(p));
}

/** Built-in roles a super admin may give. SUPER_ADMIN is only given by the command-line script. */
export const ASSIGNABLE_ROLES = ["ADMIN", "SUPPORT", "USER"] as const satisfies readonly PlatformRole[];

export const ROLE_LABEL: Record<PlatformRole, string> = {
  SUPER_ADMIN: "Super admin",
  ADMIN: "Admin",
  SUPPORT: "Support",
  USER: "User",
  CUSTOM: "Staff",
};

export const roleName = (who: RoleHolder) => (who.role === "CUSTOM" ? (who.customRole?.name ?? ROLE_LABEL.CUSTOM) : ROLE_LABEL[who.role]);

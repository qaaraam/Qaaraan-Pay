import "server-only";
import { db } from "@/lib/db";

/**
 * The access log. Rows can only be added: the database refuses changes and deletes.
 * Never put money, names inside groups, proof or messages in `detail`.
 */
export type AuditAction =
  | "auth.sign_up"
  | "auth.sign_in"
  | "auth.sign_in_failed"
  | "auth.sign_in_blocked_locked"
  | "auth.sign_out"
  | "auth.email_verified"
  | "auth.password_reset_requested"
  | "auth.password_reset"
  | "auth.password_changed"
  | "auth.two_factor_enabled"
  | "auth.two_factor_disabled"
  | "auth.two_factor_failed"
  | "auth.two_factor_passed"
  | "staff.viewed_accounts"
  | "staff.viewed_audit_log"
  | "staff.locked_account"
  | "staff.unlocked_account"
  | "staff.account_deleted"
  | "staff.changed_role"
  | "staff.viewed_feedback"
  | "feedback.sent"
  | "staff.sent_notice"
  | "staff.role_created"
  | "staff.role_updated"
  | "staff.role_deleted"
  | "staff.viewed_groups"
  | "staff.group_suspended"
  | "staff.group_removed"
  | "staff.group_restored"
  | "staff.member_suspended"
  | "staff.member_removed"
  | "staff.member_restored"
  | "system.super_admin_granted"
  | "group.created"
  | "group.updated"
  | "group.viewed"
  | "group.invite_created"
  | "group.invite_revoked"
  | "group.joined"
  | "group.rejoined"
  | "group.left"
  | "group.member_removed"
  | "group.handed_over"
  | "group.head_kept"
  | "staff.head_change_started"
  | "staff.head_change_finished"
  | "staff.head_change_stopped"
  | "proof.submitted"
  | "proof.accepted"
  | "proof.rejected"
  | "proof.undone"
  | "proof.file_opened"
  | "statement.uploaded"
  | "statement.removed"
  | "entry.money_out"
  | "entry.money_out_cancelled"
  | "entry.corrected"
  | "ask.sent"
  | "ask.closed"
  | "billing.fee_paid"
  | "billing.member_status"
  | "chat.deleted_own"
  | "chat.removed_by_odayga"
  | "account.data_downloaded"
  | "account.closed"
  | "profile.photo_changed"
  | "profile.photo_removed";

export async function audit(entry: {
  action: AuditAction;
  actorId?: string | null;
  targetType?: string;
  targetId?: string | null;
  ipAddress?: string | null;
  detail?: Record<string, string | number | boolean | null>;
}) {
  await db.auditLog.create({
    data: {
      action: entry.action,
      actorId: entry.actorId ?? null,
      targetType: entry.targetType,
      targetId: entry.targetId ?? null,
      ipAddress: entry.ipAddress ?? null,
      detail: entry.detail,
    },
  });
}

/** First address in x-forwarded-for, else x-real-ip. Only trusted behind our host's proxy. */
export function ipFrom(headers: Headers | undefined | null): string | null {
  if (!headers) return null;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim() || null;
  return headers.get("x-real-ip");
}

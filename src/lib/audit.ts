import { ulid } from "ulid";
import { db } from "@/lib/db";
import { auditEvents } from "@/lib/schema";

export type AuditEventType =
  | "OTP_SEND_REQUESTED"
  | "OTP_SEND_SKIPPED_REDIS_DOWN"
  | "OTP_SEND_SENT"
  | "OTP_VERIFY_RATE_LIMITED"
  | "OTP_VERIFY_FAILED"
  | "OTP_VERIFY_LOCKED_OUT"
  | "OTP_VERIFY_SUCCEEDED"
  | "ADMIN_MATERIALIZE_STARTED"
  | "ADMIN_MATERIALIZE_COMPLETED"
  | "ADMIN_MATERIALIZE_FAILED"
  | "ADMIN_RESET_ATTEMPTED"
  | "ADMIN_RESET_COMPLETED"
  | "ADMIN_RESET_BLOCKED"
  | "REVEAL_ACCESSED";

type AuditEventInput = {
  eventType: AuditEventType;
  actorEmail: string;
  actorRole: string;
  success: boolean;
  statusCode: number;
  metadata?: Record<string, unknown>;
  runId?: string | null;
  sourceIp?: string | null;
};

export async function logAuditEvent(input: AuditEventInput) {
  try {
    await db.insert(auditEvents).values({
      id: ulid(),
      runId: input.runId ?? null,
      eventType: input.eventType,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      sourceIp: input.sourceIp ?? null,
      success: input.success,
      statusCode: input.statusCode,
      metadata: JSON.stringify(input.metadata ?? {}),
      createdAt: Date.now(),
    });
  } catch (error) {
    console.error("Failed to persist audit event:", {
      eventType: input.eventType,
      error,
    });
  }
}

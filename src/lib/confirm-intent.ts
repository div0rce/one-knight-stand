import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { intake } from "@/lib/schema";
import { getPhaseOrThrow } from "@/lib/schedule";

export type ConfirmIntentFailureReason =
  | "WRONG_PHASE"
  | "NO_INTAKE"
  | "MISCONFIGURED"
  | "INTERNAL";

export type ConfirmIntentResult =
  | { ok: true; confirmed: true }
  | {
      ok: false;
      reason: ConfirmIntentFailureReason;
    };

export async function confirmIntentForEmail(
  email: string,
): Promise<ConfirmIntentResult> {
  try {
    const phase = getPhaseOrThrow(Date.now());
    if (phase !== "CONFIRMING") {
      return { ok: false, reason: "WRONG_PHASE" };
    }
  } catch {
    return { ok: false, reason: "MISCONFIGURED" };
  }

  try {
    const record = await db
      .select({
        confirmedAt: intake.confirmedAt,
      })
      .from(intake)
      .where(eq(intake.email, email))
      .get();

    if (!record) {
      return { ok: false, reason: "NO_INTAKE" };
    }

    if (record.confirmedAt !== null) {
      return { ok: true, confirmed: true };
    }

    const now = Date.now();
    await db
      .update(intake)
      .set({
        confirmedAt: now,
        updatedAt: now,
      })
      .where(and(eq(intake.email, email), isNull(intake.confirmedAt)))
      .run();

    // Confirm authorizes inclusion in matching; it does not guarantee pairing.
    return { ok: true, confirmed: true };
  } catch {
    return { ok: false, reason: "INTERNAL" };
  }
}

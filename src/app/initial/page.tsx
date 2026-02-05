"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StageCard } from "@/components/stage/StageCard";
import { StageShell } from "@/components/stage/StageShell";
import { StageStatement } from "@/components/stage/StageStatement";

type Phase =
  | "SURVEY"
  | "WAITING_INITIAL"
  | "CONFIRMING"
  | "WAITING_FINAL"
  | "REVEALED_FINAL";

export default function InitialMatchPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase | null>(null);
  const [hasCompletedSurvey, setHasCompletedSurvey] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
        const session = await sessionRes.json();
        if (!active) return;
        if (!session?.authenticated) {
          router.replace("/access");
          return;
        }

        const [phaseRes, statusRes] = await Promise.all([
          fetch("/api/match/state", { cache: "no-store" }),
          fetch("/api/intake/status", { cache: "no-store" }),
        ]);
        const phaseData = await phaseRes.json();
        const statusData = await statusRes.json();
        if (!active) return;

        if (typeof phaseData?.phase === "string") {
          const nextPhase = phaseData.phase as Phase;
          setPhase(nextPhase);
          if (nextPhase !== "SURVEY" && nextPhase !== "WAITING_INITIAL") {
            router.replace("/");
            return;
          }
        }

        const completed = Boolean(statusData?.completed);
        setHasCompletedSurvey(completed);

        if (!completed && phaseData?.phase === "SURVEY") {
          router.replace("/intake");
          return;
        }
      } catch {
        if (!active) return;
        router.replace("/access");
        return;
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void load();
    const intervalId = window.setInterval(() => {
      void load();
    }, 60_000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [router]);

  if (loading) {
    return (
      <StageShell>
        <StageStatement title="INITIAL MATCH IN PROGRESS" subtitle="LOADING STATUS." />
      </StageShell>
    );
  }

  const showClosedIntakeNotice = phase !== "SURVEY" && !hasCompletedSurvey;

  return (
    <StageShell>
      <StageStatement
        title="INITIAL MATCH IN PROGRESS"
        subtitle="RESULTS RELEASE ON FIRST MATCH CLOCK."
      />
      <StageCard>
        {showClosedIntakeNotice ? (
          <p className="instruction text-[var(--scarlet-primary)]">
            INTAKE CLOSED FOR CURRENT RUN.
          </p>
        ) : (
          <p className="instruction">MATCH ENGINE IS PROCESSING VERIFIED RESPONSES.</p>
        )}
        {phase === "SURVEY" && hasCompletedSurvey ? (
          <button
            type="button"
            className="instruction mt-4 underline underline-offset-4"
            onClick={() => {
              router.push("/survey?review=1");
            }}
          >
            EDIT RESPONSES
          </button>
        ) : null}
      </StageCard>
    </StageShell>
  );
}

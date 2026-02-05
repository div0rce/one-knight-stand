"use client";

export const dynamic = "force-dynamic";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StageAction } from "@/components/stage/StageAction";
import { StageCard } from "@/components/stage/StageCard";
import { StageShell } from "@/components/stage/StageShell";
import { StageStatement } from "@/components/stage/StageStatement";
import { readIntakeIdentityDraft, writeIntakeIdentityDraft } from "@/lib/intake-draft";
import {
  RELATIONSHIP_GOALS,
  normalizeRelationshipGoal,
  relationshipGoalLabel,
  type RelationshipGoal,
} from "@/lib/relationship-goals";

export default function IntakePage() {
  const router = useRouter();
  const [reviewMode, setReviewMode] = useState(false);
  const [requestedStep, setRequestedStep] = useState<string | null>(null);
  const [queryReady, setQueryReady] = useState(false);
  const [step, setStep] = useState<"identity" | "goals">("identity");
  const [gender, setGender] = useState("");
  const [interestWomen, setInterestWomen] = useState(false);
  const [interestMen, setInterestMen] = useState(false);
  const [interestNonBinary, setInterestNonBinary] = useState(false);
  const [relationshipGoal, setRelationshipGoal] = useState<RelationshipGoal | null>(null);
  const canContinueIdentity =
    gender.length > 0 && (interestWomen || interestMen || interestNonBinary);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    setReviewMode(params.get("review") === "1");
    setRequestedStep(params.get("step"));
    setQueryReady(true);
  }, []);

  useEffect(() => {
    const draft = readIntakeIdentityDraft();
    if (draft) {
      setGender(draft.gender);
      setInterestMen(draft.interests.men);
      setInterestWomen(draft.interests.women);
      setInterestNonBinary(draft.interests.nonBinary);
      setRelationshipGoal(draft.relationshipGoal);
    }
  }, []);

  useEffect(() => {
    if (requestedStep === "goals") {
      setStep("goals");
      return;
    }
    if (requestedStep === "identity") {
      setStep("identity");
    }
  }, [requestedStep]);

  useEffect(() => {
    if (!queryReady) return;
    let active = true;
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (!data?.authenticated) {
          router.replace("/access");
          return;
        }
        fetch("/api/intake/status")
          .then((res) => res.json())
          .then((status) => {
            if (!active) return;
            if (status?.completed && !reviewMode) {
              router.replace("/");
              return;
            }
            if (typeof status?.gender === "string") {
              setGender(status.gender);
            }
            if (status?.interests) {
              setInterestMen(Boolean(status.interests.men));
              setInterestWomen(Boolean(status.interests.women));
              setInterestNonBinary(Boolean(status.interests.nonBinary));
            }
            if (typeof status?.relationshipGoal === "string") {
              const normalizedGoal = normalizeRelationshipGoal(status.relationshipGoal);
              if (normalizedGoal) {
                setRelationshipGoal(normalizedGoal as RelationshipGoal);
              }
            }
          })
          .catch(() => {});
      })
      .catch(() => {
        if (!active) return;
        router.replace("/access");
      });

    return () => {
      active = false;
    };
  }, [router, reviewMode, queryReady]);

  return (
    <StageShell>
      <StageStatement
        eyebrow="INTAKE"
        title={step === "identity" ? "IDENTITY LOCK" : "RELATIONSHIP GOALS"}
        subtitle={
          step === "identity"
            ? "DECLARE GENDER AND MATCH INTENT."
            : "SELECT WHAT YOU WANT FROM THIS MATCH."
        }
      />
      <StageCard>
        {step === "identity" ? (
          <>
            <p className="meta mb-3">I AM</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Woman", value: "woman" },
                { label: "Man", value: "man" },
                { label: "Non-binary", value: "non-binary" },
              ].map(({ label, value }) => {
                const active = gender === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGender(value)}
                    className={`rounded-lg border px-4 py-3 text-sm font-semibold uppercase tracking-[0.2em] transition ${
                      active
                        ? "border-[var(--scarlet-primary)] text-[var(--scarlet-primary)]"
                        : "border-white/10 text-[var(--white-primary)] hover:border-white/30"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <p className="meta mb-3 mt-6">I MATCH WITH</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-black/40 px-4 py-3 text-sm text-[var(--white-primary)]">
                <input
                  type="checkbox"
                  checked={interestWomen}
                  onChange={(event) => setInterestWomen(event.target.checked)}
                  className="h-4 w-4 accent-[var(--scarlet-primary)]"
                />
                WOMEN
              </label>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-black/40 px-4 py-3 text-sm text-[var(--white-primary)]">
                <input
                  type="checkbox"
                  checked={interestMen}
                  onChange={(event) => setInterestMen(event.target.checked)}
                  className="h-4 w-4 accent-[var(--scarlet-primary)]"
                />
                MEN
              </label>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-black/40 px-4 py-3 text-sm text-[var(--white-primary)]">
                <input
                  type="checkbox"
                  checked={interestNonBinary}
                  onChange={(event) => setInterestNonBinary(event.target.checked)}
                  className="h-4 w-4 accent-[var(--scarlet-primary)]"
                />
                NON-BINARY
              </label>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              className="mb-4 inline-flex h-8 items-center rounded-full border border-white/15 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)] sm:h-9 sm:px-4 sm:text-[11px]"
              onClick={() => setStep("identity")}
            >
              ← BACK
            </button>
            <p className="meta mb-3">WHAT ARE YOU LOOKING FOR?</p>
            <div className="grid gap-3">
              {RELATIONSHIP_GOALS.map((goal) => {
                const active = relationshipGoal === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => setRelationshipGoal(goal)}
                    className={`rounded-lg border px-4 py-3 text-left text-sm font-semibold uppercase tracking-[0.12em] transition ${
                      active
                        ? "border-[var(--scarlet-primary)] text-[var(--scarlet-primary)]"
                        : "border-white/10 text-[var(--white-primary)] hover:border-white/30"
                    }`}
                  >
                    {relationshipGoalLabel(goal)}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </StageCard>
      <StageAction
        label={step === "identity" ? "CONTINUE" : reviewMode ? "RETURN TO REVIEW" : "START SURVEY"}
        disabled={step === "identity" ? !canContinueIdentity : relationshipGoal === null}
        onClick={() => {
          if (step === "identity") {
            setStep("goals");
            return;
          }
          if (!relationshipGoal) return;
          writeIntakeIdentityDraft({
            gender,
            interests: {
              men: interestMen,
              women: interestWomen,
              nonBinary: interestNonBinary,
            },
            relationshipGoal,
          });
          router.replace(reviewMode ? "/survey?review=1" : "/survey");
        }}
      />
    </StageShell>
  );
}

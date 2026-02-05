"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { StageAction } from "@/components/stage/StageAction";
import { StageCard } from "@/components/stage/StageCard";
import { StageShell } from "@/components/stage/StageShell";
import { StageStatement } from "@/components/stage/StageStatement";
import { TrustFooter } from "@/components/stage/TrustFooter";
import {
  clearIntakeIdentityDraft,
  readIntakeIdentityDraft,
} from "@/lib/intake-draft";
import { SURVEY_VERSION } from "@/lib/survey-contract";
import {
  surveyIdSet,
  surveyQuestions,
  type SurveyAnswerMap,
  type SurveyId,
  type SurveyOption,
} from "@/lib/survey-questions";

type CountdownGateProps = {
  targetMs: number;
  serverNowMs: number;
};

function CountdownSkeleton() {
  return (
    <div className="mt-6 w-full max-w-3xl">
      <p className="meta mb-3 text-center opacity-60">RELEASE COUNTDOWN</p>
      <div className="grid grid-cols-5 gap-2 text-center sm:gap-4">
        {["DAYS", "HOURS", "MINUTES", "SECONDS", "MS"].map((label) => (
          <div key={label}>
            <p className={`headline text-3xl sm:text-4xl ${label === "MS" ? "opacity-60" : ""}`}>
              --
            </p>
            <p className={`meta mt-1 text-[10px] sm:text-xs ${label === "MS" ? "opacity-60" : ""}`}>
              {label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

const StageCountdown = dynamic(
  () =>
    import("@/components/stage/StageCountdown").then(
      (module) => module.StageCountdown,
    ),
  {
    ssr: false,
    loading: () => <CountdownSkeleton />,
  },
);

function CountdownGate({ targetMs, serverNowMs }: CountdownGateProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <CountdownSkeleton />;
  }

  return <StageCountdown targetMs={targetMs} serverNowMs={serverNowMs} />;
}

type Stage =
  | "LANDING"
  | "AUTH_EMAIL"
  | "AUTH_CODE"
  | "IDENTITY"
  | "SURVEY"
  | "WAITING_INITIAL"
  | "CONFIRMING"
  | "WAITING_FINAL"
  | "REVEALED_FINAL";

type Phase =
  | "SURVEY"
  | "WAITING_INITIAL"
  | "CONFIRMING"
  | "WAITING_FINAL"
  | "REVEALED_FINAL";

const RESEND_COOLDOWN_MS = 60_000;
const OTP_TTL_MS = 10 * 60_000;
const FALLBACK_INITIAL_REVEAL_AT = "2026-02-12T12:00:00-05:00";

function parseBootInitialRevealAtMs() {
  const rawRevealAt =
    process.env.NEXT_PUBLIC_MATCH_INITIAL_REVEAL_AT ??
    FALLBACK_INITIAL_REVEAL_AT;
  const parsedRevealAt = Date.parse(rawRevealAt);
  if (Number.isFinite(parsedRevealAt)) {
    return parsedRevealAt;
  }
  return Date.parse(FALLBACK_INITIAL_REVEAL_AT);
}


function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export default function Home() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("LANDING");
  const [email, setEmail] = useState("");
  const [sendState, setSendState] = useState<"idle" | "sending" | "sent">(
    "idle",
  );
  const [code, setCode] = useState("");
  const [verifyState, setVerifyState] = useState<"idle" | "verifying">("idle");
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [cooldownEndsAt, setCooldownEndsAt] = useState<number | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendRemaining, setResendRemaining] = useState(0);
  const [expiresRemaining, setExpiresRemaining] = useState(0);
  const [gender, setGender] = useState("");
  const [interestWomen, setInterestWomen] = useState(false);
  const [interestMen, setInterestMen] = useState(false);
  const [interestNonBinary, setInterestNonBinary] = useState(false);
  const [relationshipGoal, setRelationshipGoal] = useState<string | null>(null);
  const [surveyIndex, setSurveyIndex] = useState(0);
  const [surveyAnswers, setSurveyAnswers] = useState<SurveyAnswerMap>({});
  const [surveySubmitError, setSurveySubmitError] = useState<string | null>(
    null,
  );
  const [serverPhase, setServerPhase] = useState<Phase | null>(null);
  const [serverNowMs, setServerNowMs] = useState<number>(() => Date.now());
  const [initialRevealAtMs, setInitialRevealAtMs] = useState<number>(
    () => parseBootInitialRevealAtMs(),
  );
  const [isSubmittingSurvey, setIsSubmittingSurvey] = useState(false);
  const [hasCompletedSurvey, setHasCompletedSurvey] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [revealLoading, setRevealLoading] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [revealMatchedEmail, setRevealMatchedEmail] = useState<string | null>(
    null,
  );
  const [revealEligible, setRevealEligible] = useState<boolean | null>(null);
  const [selectedOption, setSelectedOption] = useState<SurveyOption | null>(null);
  const [isEnteringRun, setIsEnteringRun] = useState(false);
  const surveyMeasureRef = useRef<HTMLDivElement | null>(null);
  const [surveyQuestionMinHeight, setSurveyQuestionMinHeight] = useState(0);

  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);
  const isScarletmailEmail = normalizedEmail.endsWith("@scarletmail.rutgers.edu");
  const showEmailWarning = email.length > 0 && !isScarletmailEmail;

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
    let active = true;
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (!data?.authenticated) return;
        fetch("/api/intake/status")
          .then((res) => res.json())
          .then((intakeStatus) => {
            if (!active || !intakeStatus) return;
            if (intakeStatus.completed) {
              setHasCompletedSurvey(true);
              setStage("LANDING");
              setIsConfirmed(Boolean(intakeStatus.confirmed));
              if (typeof intakeStatus.gender === "string") {
                setGender(intakeStatus.gender);
              }
              if (intakeStatus.interests) {
                setInterestMen(Boolean(intakeStatus.interests.men));
                setInterestWomen(Boolean(intakeStatus.interests.women));
                setInterestNonBinary(Boolean(intakeStatus.interests.nonBinary));
              }
              if (typeof intakeStatus.relationshipGoal === "string") {
                setRelationshipGoal(intakeStatus.relationshipGoal);
              }
              if (
                intakeStatus.surveyAnswers &&
                typeof intakeStatus.surveyAnswers === "object"
              ) {
                // surveyAnswers is guaranteed normalized by /api/intake/status
                const answers = intakeStatus.surveyAnswers;
                if (answers && typeof answers === "object") {
                  const next: SurveyAnswerMap = {};
                  for (const [key, value] of Object.entries(
                    answers as Record<string, unknown>,
                  )) {
                    if (typeof value !== "string" && typeof value !== "number") {
                      continue;
                    }
                    if (surveyIdSet.has(key)) {
                      next[key as SurveyId] = value as SurveyOption;
                      continue;
                    }
                    const index = Number(key);
                    if (
                      Number.isInteger(index) &&
                      index >= 0 &&
                      index < surveyQuestions.length
                    ) {
                      const id = surveyQuestions[index].id;
                      next[id] = value as SurveyOption;
                    }
                  }
                  setSurveyAnswers(next);
                }
              }
              clearIntakeIdentityDraft();
              return;
            }

            // Authenticated but intake incomplete:
            // stay on landing until user explicitly enters run again.
          })
          .catch(() => {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (cooldownEndsAt) {
        setResendRemaining(Math.max(0, cooldownEndsAt - Date.now()));
      } else {
        setResendRemaining(0);
      }
      if (expiresAt) {
        setExpiresRemaining(Math.max(0, expiresAt - Date.now()));
      } else {
        setExpiresRemaining(0);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [cooldownEndsAt, expiresAt]);

  const triggerSendCode = async () => {
    setSendState("sending");
    setVerifyError(null);
    setStage("AUTH_CODE");
    const now = Date.now();
    setCooldownEndsAt(now + RESEND_COOLDOWN_MS + Math.random() * 1000);
    setExpiresAt(now + OTP_TTL_MS);
    setCode("");
    try {
      await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {
    } finally {
      setSendState("sent");
    }
  };

  const handleVerify = async () => {
    if (verifyState === "verifying") return;
    setVerifyState("verifying");
    setVerifyError(null);
    setSurveySubmitError(null);
    try {
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        setVerifyError(data?.error ?? "Invalid or expired code");
        setVerifyState("idle");
        return;
      }
      setVerifyState("idle");
      router.replace("/intake");
    } catch {
      setVerifyError("Network error. Try again.");
      setVerifyState("idle");
    }
  };

  const canResend = resendRemaining <= 0;
  const canContinueIdentity =
    gender.length > 0 && (interestWomen || interestMen || interestNonBinary);
  const currentQuestion = surveyQuestions[surveyIndex];
  const isSurveyReview = surveyIndex >= surveyQuestions.length;

  useEffect(() => {
    if (stage === "SURVEY") {
      if (!currentQuestion) {
        setSelectedOption(null);
        return;
      }
      setSelectedOption(surveyAnswers[currentQuestion.id] ?? null);
    }
  }, [stage, surveyIndex, surveyAnswers, currentQuestion]);

  useEffect(() => {
    if (stage === "SURVEY") {
      setIsSubmittingSurvey(false);
      setSurveySubmitError(null);
    }
  }, [stage]);

  useEffect(() => {
    const measureSurveyQuestionHeights = () => {
      const root = surveyMeasureRef.current;
      if (!root) return;
      const heights = Array.from(
        root.querySelectorAll<HTMLElement>("[data-survey-measure]"),
      ).map((element) => element.offsetHeight);
      const maxHeight = Math.max(0, ...heights);
      if (maxHeight > 0) {
        setSurveyQuestionMinHeight(maxHeight);
      }
    };

    measureSurveyQuestionHeights();
    window.addEventListener("resize", measureSurveyQuestionHeights);
    return () => {
      window.removeEventListener("resize", measureSurveyQuestionHeights);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const fetchPhase = async () => {
      try {
        const res = await fetch("/api/match/state", { cache: "no-store" });
        const data = await res.json();
        if (active && data?.phase) {
          setServerPhase(data.phase as Phase);
          if (typeof data.serverNowMs === "number") {
            setServerNowMs(data.serverNowMs);
          }
          if (typeof data.initialRevealAtMs === "number") {
            setInitialRevealAtMs(data.initialRevealAtMs);
          }
        }
      } catch {}
    };
    fetchPhase();
    const id = setInterval(fetchPhase, 60_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!serverPhase || serverPhase === "SURVEY") return;
    if (!hasCompletedSurvey) {
      setStage("LANDING");
      return;
    }
    if (serverPhase === "CONFIRMING") {
      setStage(isConfirmed ? "WAITING_FINAL" : "CONFIRMING");
      return;
    }
    setStage(serverPhase === "WAITING_INITIAL" ? "LANDING" : serverPhase);
  }, [serverPhase, hasCompletedSurvey, isConfirmed]);

  useEffect(() => {
    if (stage !== "REVEALED_FINAL") return;
    let active = true;
    setRevealLoading(true);
    setRevealError(null);

    fetch("/api/match/reveal", { cache: "no-store" })
      .then(async (res) => {
        let data: {
          matched?: boolean;
          eligible?: boolean;
          email?: string;
          error?: string;
        } | null = null;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        if (!active) return;
        if (!res.ok || data?.error) {
          setRevealMatchedEmail(null);
          setRevealEligible(null);
          setRevealError(data?.error ?? "Unable to load final match.");
          return;
        }

        setRevealError(null);
        setRevealMatchedEmail(
          data?.matched && typeof data.email === "string" ? data.email : null,
        );
        setRevealEligible(typeof data?.eligible === "boolean" ? data.eligible : null);
      })
      .catch(() => {
        if (!active) return;
        setRevealMatchedEmail(null);
        setRevealEligible(null);
        setRevealError("Unable to load final match.");
      })
      .finally(() => {
        if (!active) return;
        setRevealLoading(false);
      });

    return () => {
      active = false;
    };
  }, [stage]);

  useEffect(() => {
    if (stage !== "LANDING") return;

    const revealTargets = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal='post-cta']"),
    );
    const parallaxTargets = Array.from(
      document.querySelectorAll<HTMLElement>("[data-parallax='post-cta']"),
    );

    if (revealTargets.length === 0 && parallaxTargets.length === 0) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReducedMotion) {
      revealTargets.forEach((target) => target.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -80px 0px" },
    );

    for (const target of revealTargets) {
      observer.observe(target);
    }

    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const viewportHeight = window.innerHeight || 1;

      for (const target of parallaxTargets) {
        const speed = Number(target.dataset.parallaxSpeed ?? "0");
        if (!Number.isFinite(speed) || speed === 0) continue;

        const rect = target.getBoundingClientRect();
        const progress =
          (viewportHeight - rect.top) / (viewportHeight + rect.height);
        const clamped = Math.max(0, Math.min(1, progress));
        const offset = (clamped - 0.5) * 2 * speed;
        target.style.setProperty("--parallax-y", `${offset.toFixed(2)}px`);
      }
    };

    const requestParallaxUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener("scroll", requestParallaxUpdate, { passive: true });
    window.addEventListener("resize", requestParallaxUpdate);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", requestParallaxUpdate);
      window.removeEventListener("resize", requestParallaxUpdate);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [stage]);

  const handleSurveySubmit = async (answersOverride?: SurveyAnswerMap) => {
    if (isSubmittingSurvey) return;
    if (!relationshipGoal) {
      setSurveySubmitError("Relationship goal missing. Return to intake.");
      return;
    }
    setIsSubmittingSurvey(true);
    setSurveySubmitError(null);
    const answers =
      answersOverride ??
      (currentQuestion && selectedOption != null
        ? {
            ...surveyAnswers,
            [currentQuestion.id]: selectedOption,
          }
        : { ...surveyAnswers });
    const expectedCount = surveyQuestions.length;
    const answeredCount = surveyQuestions.filter(
      (question) => answers[question.id] != null,
    ).length;
    if (answeredCount !== expectedCount) {
      setSurveySubmitError("Survey incomplete.");
      setIsSubmittingSurvey(false);
      return;
    }
    try {
      const res = await fetch("/api/intake/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gender,
          interests: {
            men: interestMen,
            women: interestWomen,
            nonBinary: interestNonBinary,
          },
          relationshipGoal,
          surveyVersion: SURVEY_VERSION,
          surveyAnswers: answers,
        }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        setSurveySubmitError(data?.error ?? "Failed to save survey.");
        setIsSubmittingSurvey(false);
        return;
      }
      setSurveyAnswers(answers);
      setHasCompletedSurvey(true);
      setIsConfirmed(false);
      router.replace("/initial");
    } catch {
      setSurveySubmitError("Failed to save survey.");
      setIsSubmittingSurvey(false);
    }
  };

  const handleConfirmInterest = async () => {
    if (isConfirming || isConfirmed) return;
    setIsConfirming(true);
    setConfirmError(null);
    try {
      const res = await fetch("/api/intake/confirm", { method: "POST" });
      let data: { confirmed?: boolean; error?: string } | null = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (res.ok && data?.confirmed === true) {
        setIsConfirmed(true);
        setConfirmError(null);
        setStage("WAITING_FINAL");
        return;
      }

      if (res.status === 403) {
        setConfirmError("Confirmation window has closed.");
        setStage("WAITING_FINAL");
        return;
      }

      const message =
        typeof data?.error === "string"
          ? data.error
          : "Failed to confirm interest. Try again.";
      setConfirmError(message);
    } catch {
      setConfirmError("Failed to confirm interest. Try again.");
    } finally {
      setIsConfirming(false);
    }
  };

  const handleGoHome = () => {
    window.location.href = "/";
  };

  const handleEnterRun = async () => {
    if (isEnteringRun) return;
    setIsEnteringRun(true);
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await response.json();
      if (session?.authenticated) {
        try {
          const statusResponse = await fetch("/api/intake/status", { cache: "no-store" });
          const status = await statusResponse.json();
          if (!status?.completed) {
            router.push("/intake");
            return;
          }

          const phaseResponse = await fetch("/api/match/state", { cache: "no-store" });
          const phaseData = await phaseResponse.json();
          if (phaseData?.phase === "SURVEY" || phaseData?.phase === "WAITING_INITIAL") {
            router.push("/initial");
            return;
          }
        } catch {
          // If enrichment lookups fail, fall back to home.
        }
        router.push("/");
        return;
      }
      router.push("/access");
    } catch {
      router.push("/access");
    } finally {
      setIsEnteringRun(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--black-true)] text-[var(--white-primary)]">
      <div className="relative overflow-hidden">
        <div className="event-hearts" />
        <div className="pointer-events-none absolute inset-0">
          <div className="event-wave absolute -top-44 left-1/2 h-[560px] w-[560px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(193,18,31,0.22),rgba(0,0,0,0))]" />
          <div className="event-wave absolute bottom-0 right-0 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle_at_center,rgba(122,12,20,0.24),rgba(0,0,0,0))]" />
        </div>

        {stage === "LANDING" && (
          <StageShell className="justify-start !py-0">
            <div className="relative z-10 flex w-full flex-col items-center">
              <div className="relative flex min-h-[calc(100svh+1px)] w-full flex-col items-center justify-center pb-[5px]">
                <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[5px] z-0 px-1">
                  <Image
                    src="/knight-watermark.svg"
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="(max-width: 768px) calc(100vw - 8px), 760px"
                    className="select-none object-contain opacity-[0.14]"
                    priority={false}
                  />
                </div>

                <div className="relative z-10 flex w-full flex-col items-center">
                  <div className="max-w-2xl">
                <StageStatement
                  eyebrow="ONE KNIGHT STAND"
                  title={"MIDTERMS ARE HARD.\nVALENTINE'S DAY IS HARDER."}
                  titleClassName="py-[10px] !text-[clamp(1.5rem,4vw,2.55rem)]"
                  subtitle={"Your Scarlet Knight is waiting for you.\nOne match. That’s it."}
                  secondarySubtitleClassName="headline !text-base sm:!text-base !leading-normal !text-[var(--scarlet-primary)] !opacity-100"
                />
                  </div>
                  <div aria-hidden className="h-6 sm:h-8" />
                  <div className="mb-10">
                    <CountdownGate
                      targetMs={initialRevealAtMs}
                      serverNowMs={serverNowMs}
                    />
                  </div>
                  <StageAction
                    label={isEnteringRun ? "CHECKING ACCESS" : "ENTER THE RUN"}
                    onClick={() => {
                      void handleEnterRun();
                    }}
                    disabled={isEnteringRun}
                  />
                  <p className="instruction mt-3 text-center text-[11px] uppercase tracking-[0.12em] opacity-60">
                    Student project · Not affiliated with Rutgers University
                  </p>
                </div>
              </div>

              <div
                data-reveal="post-cta"
                data-parallax="post-cta"
                data-parallax-speed="16"
                className="post-cta-reveal post-cta-parallax mt-10 w-full max-w-3xl border-y border-white/10 py-8 text-left"
              >
                <p className="headline text-2xl tracking-[0.08em] sm:text-3xl">THE RUN</p>
                <div className="mt-[21px] space-y-4">
                  <div className="grid grid-cols-[96px_1fr] items-baseline gap-3">
                    <p className="meta !text-[var(--scarlet-primary)] !opacity-100">
                      STEP IN
                    </p>
                    <p className="instruction">Verify with Rutgers ScarletMail.</p>
                  </div>
                  <div className="grid grid-cols-[96px_1fr] items-baseline gap-3">
                    <p className="meta !text-[var(--scarlet-primary)] !opacity-100">
                      COMMIT
                    </p>
                    <p className="instruction">Answer one short survey.</p>
                  </div>
                  <div className="grid grid-cols-[96px_1fr] items-baseline gap-3">
                    <p className="meta !text-[var(--scarlet-primary)] !opacity-100">
                      RECEIVE
                    </p>
                    <p className="instruction">You&apos;re given one pairing.</p>
                  </div>
                </div>

                <div className="my-7 w-full border-t border-white/10" />

                <p className="instruction">
                  If your match never responds, you may be offered one controlled rematch.
                  <br />
                  No browsing. No retries. No guarantees.
                </p>
                <p className="headline mt-8 text-xl tracking-[0.06em]">
                  <span className="block">ONE RUN. ONE MATCH.</span>
                  <span className="block">THEN IT ENDS.</span>
                </p>

                <div className="my-7 w-full border-t border-white/10" />

                <div className="space-y-2">
                  <div className="grid grid-cols-[120px_1fr] items-baseline gap-3">
                    <p className="instruction">FEB 10–11</p>
                    <p className="instruction">Sign up</p>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] items-baseline gap-3">
                    <p className="instruction">FEB 12</p>
                    <p className="instruction">First match</p>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] items-baseline gap-3">
                    <p className="instruction">FEB 12–13</p>
                    <p className="instruction">Confirm interest</p>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] items-baseline gap-3">
                    <p className="instruction">FEB 14</p>
                    <p className="instruction">Final reveal</p>
                  </div>
                </div>
              </div>

              <TrustFooter />
            </div>
          </StageShell>
        )}

        {stage === "AUTH_EMAIL" && (
          <StageShell className="py-16">
            <div className="w-full max-w-xl space-y-10">
              <div className="text-center">
                <Image
                  src="/knight-watermark.svg"
                  alt=""
                  aria-hidden="true"
                  width={112}
                  height={112}
                  className="mx-auto w-28 select-none opacity-10"
                />
              </div>

              <div className="space-y-4 text-center">
                <h1 className="headline text-4xl sm:text-5xl">ACCESS RESTRICTED</h1>
                <p className="instruction text-sm uppercase tracking-[0.14em] opacity-80">
                  SCARLETMAIL VERIFICATION REQUIRED
                </p>
                <p className="instruction mx-auto max-w-lg leading-relaxed">
                  Request a single-use code to verify your student status.
                </p>
              </div>

              <form
                className="mx-auto w-full max-w-md space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!isScarletmailEmail || sendState === "sending") return;
                  void triggerSendCode();
                }}
              >
                <label className="instruction block text-sm font-medium uppercase tracking-[0.14em]">
                  SCARLETMAIL
                  <input
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="yourname@scarletmail.rutgers.edu"
                    className={`mt-3 w-full rounded-lg border bg-black/40 px-4 py-3 text-sm text-[var(--white-primary)] outline-none transition focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${
                      showEmailWarning
                        ? "border-[var(--scarlet-primary)] focus:border-[var(--scarlet-primary)]"
                        : "border-white/20 focus:border-[var(--scarlet-primary)]"
                    }`}
                  />
                </label>
                {showEmailWarning ? (
                  <p className="instruction text-[var(--scarlet-primary)]">
                    USE A VALID SCARLETMAIL ADDRESS.
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="w-full rounded-full bg-[var(--scarlet-primary)] px-6 py-3 text-sm font-semibold uppercase tracking-[0.24em] text-[var(--white-primary)] transition hover:bg-[var(--scarlet-dim)] disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={sendState === "sending" || !isScarletmailEmail}
                >
                  {sendState === "sending" ? "REQUESTING CODE" : "REQUEST ACCESS CODE"}
                </button>
              </form>

              <div className="flex justify-center gap-6 text-sm opacity-70">
                <a className="instruction underline-offset-4 hover:underline" href="/about">
                  ABOUT
                </a>
                <a className="instruction underline-offset-4 hover:underline" href="/privacy">
                  PRIVACY
                </a>
              </div>
            </div>
          </StageShell>
        )}

        {stage === "AUTH_CODE" && (
          <StageShell>
            <StageStatement
              eyebrow="CODE VERIFICATION"
              title="CONFIRM ACCESS"
              subtitle="ENTER THE SIX-DIGIT CODE."
            />
            <StageCard>
              <button
                type="button"
                className="instruction mb-4 inline-flex underline underline-offset-4 opacity-80 hover:opacity-100"
                onClick={handleGoHome}
              >
                ← BACK HOME
              </button>
              <input
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                placeholder="------"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-4 py-4 text-center font-mono text-xl tracking-[0.6em] text-[var(--white-primary)] outline-none focus:border-[var(--scarlet-primary)]"
              />
              {verifyError ? (
                <p className="instruction mt-3 text-[var(--scarlet-primary)]">
                  {verifyError}
                </p>
              ) : null}
              <div className="mt-4 flex items-center justify-between text-xs">
                <span className="meta">
                  EXPIRES {expiresRemaining > 0 ? formatCountdown(expiresRemaining) : "0:00"}
                </span>
                <button
                  type="button"
                  className="instruction underline underline-offset-4 disabled:opacity-50"
                  onClick={triggerSendCode}
                  disabled={!canResend}
                >
                  {canResend ? "REQUEST NEW CODE" : `WAIT ${formatCountdown(resendRemaining)}`}
                </button>
              </div>
            </StageCard>
            <StageAction
              label={verifyState === "verifying" ? "VERIFYING" : "CONFIRM ACCESS"}
              onClick={handleVerify}
            />
          </StageShell>
        )}

        {stage === "IDENTITY" && (
          <StageShell>
            <StageStatement
              eyebrow="INTAKE"
              title="IDENTITY LOCK"
              subtitle="DECLARE GENDER AND MATCH INTENT."
            />
            <StageCard>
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
            </StageCard>
            <StageAction
              label="CONTINUE"
              onClick={() => router.push("/survey")}
              disabled={!canContinueIdentity}
            />
          </StageShell>
        )}

        {stage === "SURVEY" && (
          <StageShell>
            <div
              ref={surveyMeasureRef}
              aria-hidden="true"
              className="pointer-events-none fixed -left-[10000px] top-0 w-[min(calc(100vw-3rem),42rem)] opacity-0"
            >
              {surveyQuestions.map((question) => (
                <div key={question.id} data-survey-measure className="space-y-4">
                  <p className="instruction">{question.prompt}</p>
                  {question.type === "likert" ? (
                    <div className="mt-4 flex items-center justify-between gap-2 sm:gap-3">
                      {question.options.map((option) => (
                        <div
                          key={`${question.id}-${option}`}
                          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-sm font-semibold"
                        >
                          {option}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid gap-3">
                      {question.options.map((option) => (
                        <div
                          key={`${question.id}-${option}`}
                          className="w-full rounded-lg border border-white/10 px-4 py-3 text-sm"
                        >
                          {option}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <StageStatement
              eyebrow="SURVEY"
              title="MATCH SIGNALS"
            />
            <StageCard>
              <div className="mb-4 flex items-center justify-between">
                <button
                  type="button"
                  className="inline-flex h-8 items-center rounded-full border border-white/15 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)] sm:h-9 sm:px-4 sm:text-[11px]"
                  onClick={() => {
                    if (isSurveyReview) {
                      setSurveyIndex(surveyQuestions.length - 1);
                      return;
                    }
                    if (surveyIndex === 0) {
                      router.replace("/intake");
                      return;
                    }
                    setSurveyIndex((prev) => Math.max(0, prev - 1));
                  }}
                >
                  ← BACK
                </button>
                <span className="meta">
                  {isSurveyReview
                    ? `REVIEW ${surveyQuestions.length}/${surveyQuestions.length}`
                    : `${surveyIndex + 1}/${surveyQuestions.length}`}
                </span>
              </div>
              {isSurveyReview ? (
                <div>
                  <p className="instruction mb-4">REVIEW ALL ANSWERS BEFORE SUBMITTING.</p>
                  <div className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
                    {surveyQuestions.map((question, index) => (
                      <div
                        key={question.id}
                        className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"
                      >
                        <div className="flex items-center justify-between">
                          <p className="meta text-[10px]">{`Q${index + 1}`}</p>
                          <button
                            type="button"
                            aria-label={`Edit question ${index + 1}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)]"
                            onClick={() => {
                              setSurveyIndex(index);
                              setSurveySubmitError(null);
                            }}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            >
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                            </svg>
                          </button>
                        </div>
                        <p className="instruction mt-1">{question.prompt}</p>
                        <p className="instruction mt-2 text-[var(--scarlet-primary)]">
                          {String(surveyAnswers[question.id] ?? "UNANSWERED")}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  style={
                    surveyQuestionMinHeight > 0
                      ? { minHeight: `${surveyQuestionMinHeight}px` }
                      : undefined
                  }
                >
                  <p className="instruction">{currentQuestion.prompt}</p>
                  {currentQuestion.type === "likert" ? (
                    <div className="mt-4 flex items-center justify-between gap-2 sm:gap-3">
                      {currentQuestion.options.map((option) => {
                        const active = selectedOption === option;
                        return (
                          <button
                            key={`${currentQuestion.id}-${option}`}
                            type="button"
                            onClick={() => setSelectedOption(option)}
                            aria-label={`Select ${option}`}
                            className={`flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold transition sm:h-11 sm:w-11 ${
                              active
                                ? "border-[var(--scarlet-primary)] text-[var(--scarlet-primary)]"
                                : "border-white/10 text-[var(--white-primary)] hover:border-white/30"
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3">
                      {currentQuestion.options.map((option) => {
                        const active = selectedOption === option;
                        return (
                          <button
                            key={`${currentQuestion.id}-${option}`}
                            onClick={() => setSelectedOption(option)}
                            className={`w-full rounded-lg border px-4 py-3 text-sm transition ${
                              active
                                ? "border-[var(--scarlet-primary)] text-[var(--scarlet-primary)]"
                                : "border-white/10 text-[var(--white-primary)] hover:border-white/30"
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              {surveySubmitError ? (
                <p className="instruction mt-4 text-[var(--scarlet-primary)]">
                  {surveySubmitError}
                </p>
              ) : null}
            </StageCard>
            <StageAction
              label={
                isSubmittingSurvey
                  ? "SUBMITTING"
                  : isSurveyReview
                    ? "SUBMIT RESPONSES"
                    : surveyIndex >= surveyQuestions.length - 1
                      ? "REVIEW ALL ANSWERS"
                    : "CONTINUE"
              }
              disabled={isSubmittingSurvey || (!isSurveyReview && !selectedOption)}
              onClick={() => {
                if (isSubmittingSurvey) return;
                if (isSurveyReview) {
                  void handleSurveySubmit(surveyAnswers);
                  return;
                }
                if (!selectedOption) return;
                const isLast = surveyIndex >= surveyQuestions.length - 1;
                if (isLast) {
                  setSurveyAnswers((prev) => ({
                    ...prev,
                    [currentQuestion.id]: selectedOption,
                  }));
                  setSurveyIndex(surveyQuestions.length);
                  setSelectedOption(null);
                  return;
                }
                setSurveyAnswers((prev) => ({
                  ...prev,
                  [currentQuestion.id]: selectedOption,
                }));
                setSurveyIndex((prev) => prev + 1);
                setSelectedOption(null);
              }}
            />
          </StageShell>
        )}

        {stage === "CONFIRMING" && (
          <StageShell>
            <StageStatement
              eyebrow="INITIAL RELEASED"
              title="CONFIRM INTENT"
              subtitle="CONFIRMATION AUTHORIZES INCLUSION. CONFIRMATION DOES NOT GUARANTEE PAIRING."
            />
            <StageAction
              label={isConfirmed ? "INTENT CONFIRMED" : isConfirming ? "CONFIRMING" : "CONFIRM INTENT"}
              disabled={isConfirmed || isConfirming}
              onClick={handleConfirmInterest}
            />
            {confirmError ? (
              <p className="instruction mt-4 text-[var(--scarlet-primary)]">
                {confirmError}
              </p>
            ) : null}
          </StageShell>
        )}

        {stage === "WAITING_FINAL" && (
          <StageShell>
            <StageStatement
              eyebrow="STATUS"
              title="FINAL MATCH IN PROGRESS"
              subtitle="MUTUAL CONFIRMATIONS ARE LOCKING."
            />
          </StageShell>
        )}

        {stage === "REVEALED_FINAL" && (
          <StageShell>
            {revealLoading ? (
              <StageStatement
                eyebrow="RESULTS"
                title="RESULTS RELEASE IN PROGRESS"
                subtitle="FINAL RECORD LOADING."
              />
            ) : revealError ? (
              <StageStatement
                eyebrow="RESULTS"
                title="RESULTS UNAVAILABLE"
                subtitle={revealError}
              />
            ) : revealMatchedEmail ? (
              <>
                <StageStatement
                  eyebrow="RESULTS RELEASED"
                  title="FINAL MATCH CONFIRMED"
                  subtitle="DIRECT CONTACT RELEASED."
                />
                <p className="emphasis mt-8">{revealMatchedEmail}</p>
              </>
            ) : revealEligible === false ? (
              <StageStatement
                eyebrow="RESULTS RELEASED"
                title="NO ELIGIBLE ENTRY"
                subtitle="YOU WERE NOT INCLUDED IN THE FINAL RUN."
              />
            ) : (
              <StageStatement
                eyebrow="RESULTS RELEASED"
                title="NO MUTUAL MATCH"
                subtitle="NO FINAL PAIR WAS MATERIALIZED."
              />
            )}
          </StageShell>
        )}
      </div>
    </div>
  );
}

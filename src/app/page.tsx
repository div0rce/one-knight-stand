"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { StageAction } from "@/components/stage/StageAction";
import { StageCard } from "@/components/stage/StageCard";
import { StageShell } from "@/components/stage/StageShell";
import { StageStatement } from "@/components/stage/StageStatement";
import { TrustFooter } from "@/components/stage/TrustFooter";
import { SURVEY_VERSION } from "@/lib/survey-contract";

type CountdownGateProps = {
  targetMs: number;
  serverNowMs: number;
};

function CountdownSkeleton() {
  return (
    <div className="mt-8 w-full max-w-3xl rounded-2xl border border-white/10 bg-[var(--black-soft)]/70 p-5">
      <p className="meta mb-5 text-center">RELEASE COUNTDOWN</p>
      <div className="grid grid-cols-5 gap-2 text-center sm:gap-4">
        {["DAYS", "HOURS", "MINUTES", "SECONDS", "MS"].map((label) => (
          <div key={label}>
            <p className="headline text-3xl sm:text-4xl">--</p>
            <p className="meta mt-1 text-[10px] sm:text-xs">{label}</p>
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

const RUTGERS_EMAIL_REGEX = /@(scarletmail\.)?rutgers\.edu$/;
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

const surveyQuestions = [
  {
    id: "values_healthiness",
    prompt: "A relationship feels healthiest when it is:",
    options: [
      "Calm and emotionally steady, even if less exciting",
      "Intense and passionate, even if unstable at times",
      "Starts intense, then stabilizes over time",
      "Depends more on the people than the dynamic",
    ],
    type: "categorical",
  },
  {
    id: "values_mismatch_harder",
    prompt: "Which mismatch would be harder long-term?",
    options: [
      "Different financial habits",
      "Different communication styles",
      "Different social energy levels",
      "Different long-term ambitions",
    ],
    type: "categorical",
  },
  {
    id: "values_respect_signal",
    prompt: "You respect someone more when they:",
    options: [
      "Follow through quietly, without recognition",
      "Speak up even if it creates tension",
      "Adapt to others to keep peace",
      "Set firm boundaries even if misunderstood",
    ],
    type: "categorical",
  },
  {
    id: "values_trait_harder",
    prompt: "Which trait is harder for you to live with?",
    options: [
      "Emotionally expressive but inconsistent",
      "Consistent but emotionally reserved",
      "Warm but conflict-avoidant",
      "Direct but emotionally blunt",
    ],
    type: "categorical",
  },
  {
    id: "values_disagreement_danger",
    prompt: "Which future disagreement feels more dangerous?",
    options: [
      "Where to live or career direction",
      "How conflict is handled",
      "Money priorities",
      "Social boundaries with others",
    ],
    type: "categorical",
  },
  {
    id: "values_relationship_anchor",
    prompt: "What anchors a relationship more for you?",
    options: [
      "Feeling emotionally understood",
      "Sharing long-term goals",
      "Mutual effort and reliability",
      "Enjoying everyday time together",
    ],
    type: "categorical",
  },
  {
    id: "values_compromise_preference",
    prompt: "Which would you rather compromise on?",
    options: [
      "Lifestyle preferences",
      "Personal values",
      "Pace of emotional intimacy",
      "Social expectations",
    ],
    type: "categorical",
  },
  {
    id: "humor_in_serious_moments",
    prompt: "A partner who jokes during serious moments feels:",
    options: [
      "Relieving and connective",
      "Occasionally dismissive",
      "Context-dependent",
      "Invalidating",
    ],
    type: "categorical",
  },
  {
    id: "loyalty_trust_damage",
    prompt: "Which damages trust more for you?",
    options: [
      "Emotional distance",
      "Broken promises",
      "Avoiding accountability",
      "Inconsistent affection",
    ],
    type: "categorical",
  },
  {
    id: "connection_closeness_signal",
    prompt: "You feel closest to someone when they:",
    options: [
      "Show up consistently over time",
      "Share vulnerabilities early",
      "Handle conflict respectfully",
      "Support your independence",
    ],
    type: "categorical",
  },
  {
    id: "behavior_annoyed_response",
    prompt: "You’re annoyed but not angry. You usually:",
    options: [
      "Address it the same day",
      "Wait to see if it passes",
      "Say nothing unless it repeats",
      "Pull back slightly",
    ],
    type: "categorical",
  },
  {
    id: "conflict_post_argument",
    prompt: "After an argument, you tend to:",
    options: [
      "Want resolution immediately",
      "Need time alone first",
      "Distract yourself before revisiting",
      "Avoid the topic unless necessary",
    ],
    type: "categorical",
  },
  {
    id: "behavior_plan_change",
    prompt: "When plans change last minute, you feel:",
    options: [
      "Flexible",
      "Internally frustrated but accommodating",
      "Disrespected",
      "Relieved",
    ],
    type: "categorical",
  },
  {
    id: "emotion_quiet_assumption",
    prompt: "If someone you’re dating is quieter than usual, you assume:",
    options: [
      "They need space",
      "Something is wrong",
      "It’s not about you",
      "You should check in",
    ],
    type: "categorical",
  },
  {
    id: "behavior_show_care",
    prompt: "You most often show care by:",
    options: [
      "Listening and checking in",
      "Doing practical things",
      "Humor and lightness",
      "Giving autonomy",
    ],
    type: "categorical",
  },
  {
    id: "emotion_stress_support",
    prompt: "When stressed, you prefer a partner who:",
    options: [
      "Talks it through",
      "Gives space",
      "Distracts you",
      "Handles logistics",
    ],
    type: "categorical",
  },
  {
    id: "connection_loss_interest",
    prompt: "You notice loss of interest when someone:",
    options: [
      "Avoids emotional depth",
      "Becomes unreliable",
      "Stops being playful",
      "Feels emotionally closed",
    ],
    type: "categorical",
  },
  {
    id: "behavior_new_dating_pace",
    prompt: "When dating someone new, you usually:",
    options: [
      "Open up gradually",
      "Share quickly",
      "Keep things light for a while",
      "Mirror the other person’s pace",
    ],
    type: "categorical",
  },
  {
    id: "loyalty_forgotten_important",
    prompt: "A partner forgets something important to you. You:",
    options: [
      "Address it directly",
      "Feel hurt but let it go",
      "Re-evaluate the relationship",
      "Note it and watch for patterns",
    ],
    type: "categorical",
  },
  {
    id: "loyalty_partner_irritable",
    prompt: "Your partner is overwhelmed and irritable for days. You:",
    options: [
      "Offer support even if it costs your own energy",
      "Give space to protect your emotional balance",
      "Start disengaging emotionally",
      "Ask for a reset conversation",
    ],
    type: "categorical",
  },
  {
    id: "loyalty_repeat_cancels",
    prompt: "Someone you’re seeing cancels last minute repeatedly. You:",
    options: [
      "Communicate expectations clearly",
      "Lower emotional investment",
      "End things",
      "Wait to see if it improves",
    ],
    type: "categorical",
  },
  {
    id: "emotion_public_vulnerability",
    prompt: "A partner is vulnerable in public. You feel:",
    options: ["Protective", "Slightly uncomfortable", "Neutral", "Unsure how to respond"],
    type: "categorical",
  },
  {
    id: "connection_feel_appreciated",
    prompt: "You feel most appreciated when someone:",
    options: [
      "Respects your boundaries",
      "Makes time for you",
      "Expresses affection openly",
      "Supports your goals",
    ],
    type: "categorical",
  },
  {
    id: "loyalty_trust_shaken",
    prompt: "If trust is shaken, you’re more likely to:",
    options: [
      "Work through it actively",
      "Need reassurance over time",
      "Lose interest",
      "Rebuild slowly with distance",
    ],
    type: "categorical",
  },
  {
    id: "loyalty_definition",
    prompt: "You define loyalty primarily as:",
    options: [
      "Emotional consistency",
      "Exclusivity",
      "Reliability",
      "Mutual advocacy",
    ],
    type: "categorical",
  },
  {
    id: "self_partner_struggling",
    prompt: "When a partner is struggling, you’re most worried about:",
    options: [
      "Their emotional wellbeing",
      "How it affects the relationship",
      "Losing balance yourself",
      "Saying the wrong thing",
    ],
    type: "categorical",
  },
  {
    id: "lifestyle_weekend_ideal",
    prompt: "Ideal weekends look like:",
    options: [
      "Low-key and intimate",
      "Social and active",
      "A balanced mix",
      "Unstructured and spontaneous",
    ],
    type: "categorical",
  },
  {
    id: "lifestyle_money_approach",
    prompt: "Money is best approached as:",
    options: [
      "A shared planning responsibility",
      "Mostly individual",
      "Flexible and situation-dependent",
      "Something discussed only when necessary",
    ],
    type: "categorical",
  },
  {
    id: "values_future_priority",
    prompt: "Which future matters more to you right now?",
    options: [
      "Emotional stability",
      "Career fulfillment",
      "Flexibility and exploration",
      "Building a shared life",
    ],
    type: "categorical",
  },
  {
    id: "lifestyle_children_priority",
    prompt: "Children (now or someday):",
    options: ["Important", "Open but unsure", "Not a priority", "Context-dependent"],
    type: "categorical",
  },
  {
    id: "lifestyle_social_energy",
    prompt: "Your social energy is usually:",
    options: ["Introverted", "Ambiverted", "Extroverted", "Highly situational"],
    type: "categorical",
  },
  {
    id: "emotion_reassurance_need",
    prompt: "I need emotional reassurance from a partner.",
    options: [1, 2, 3, 4, 5],
    type: "likert",
  },
  {
    id: "conflict_direct_resolution",
    prompt: "I enjoy resolving conflict directly.",
    options: [1, 2, 3, 4, 5],
    type: "likert",
  },
  {
    id: "values_values_over_chemistry",
    prompt: "Shared values matter more than chemistry.",
    options: [1, 2, 3, 4, 5],
    type: "likert",
  },
  {
    id: "self_adaptability",
    prompt: "I adapt easily to a partner’s needs.",
    options: [1, 2, 3, 4, 5],
    type: "likert",
  },
  {
    id: "humor_value_in_serious",
    prompt: "I value humor in serious moments.",
    options: [1, 2, 3, 4, 5],
    type: "likert",
  },
] as const;

type SurveyQuestion = (typeof surveyQuestions)[number];
type SurveyOption = SurveyQuestion["options"][number];
type SurveyId = SurveyQuestion["id"];
type SurveyAnswerMap = Partial<Record<SurveyId, SurveyOption>>;
const surveyIdSet = new Set<string>(surveyQuestions.map((question) => question.id));

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export default function Home() {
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
  const [selectedOption, setSelectedOption] = useState<SurveyOption | null>(
    null,
  );

  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);
  const isRutgersEmail =
    normalizedEmail.length > 0 && RUTGERS_EMAIL_REGEX.test(normalizedEmail);
  const showEmailWarning = email.length > 0 && !isRutgersEmail;

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (!data?.authenticated) return;
        setStage("IDENTITY");
        fetch("/api/intake/status")
          .then((res) => res.json())
          .then((intakeStatus) => {
            if (!active || !intakeStatus) return;
            if (intakeStatus.completed) {
              setHasCompletedSurvey(true);
              setStage("WAITING_INITIAL");
              setIsConfirmed(Boolean(intakeStatus.confirmed));
              if (typeof intakeStatus.gender === "string") {
                setGender(intakeStatus.gender);
              }
              if (intakeStatus.interests) {
                setInterestMen(Boolean(intakeStatus.interests.men));
                setInterestWomen(Boolean(intakeStatus.interests.women));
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
            }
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
      setStage("IDENTITY");
    } catch {
      setVerifyError("Network error. Try again.");
      setVerifyState("idle");
    }
  };

  const canResend = resendRemaining <= 0;
  const canContinueIdentity =
    gender.length > 0 && (interestWomen || interestMen);
  const currentQuestion = surveyQuestions[surveyIndex];
  const isSurveyFinishedUI = surveyIndex >= surveyQuestions.length;
  const intakeClosed = serverPhase !== null && serverPhase !== "SURVEY";
  const showClosedIntakeNotice = intakeClosed && !hasCompletedSurvey;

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
      setStage("WAITING_INITIAL");
      return;
    }
    if (serverPhase === "CONFIRMING") {
      setStage(isConfirmed ? "WAITING_FINAL" : "CONFIRMING");
      return;
    }
    setStage(serverPhase);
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

  const handleSurveySubmit = async () => {
    if (isSubmittingSurvey) return;
    if (!selectedOption) return;
    setIsSubmittingSurvey(true);
    setSurveySubmitError(null);
    const answers: SurveyAnswerMap = {
      ...surveyAnswers,
      [currentQuestion.id]: selectedOption,
    };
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
          interests: { men: interestMen, women: interestWomen },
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
      setStage("WAITING_INITIAL");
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

  return (
    <div className="min-h-screen bg-[var(--black-true)] text-[var(--white-primary)]">
      <div className="relative overflow-hidden">
        <div className="event-hearts" />
        <div className="pointer-events-none absolute inset-0">
          <div className="event-wave absolute -top-44 left-1/2 h-[560px] w-[560px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,rgba(193,18,31,0.22),rgba(0,0,0,0))]" />
          <div className="event-wave absolute bottom-0 right-0 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle_at_center,rgba(122,12,20,0.24),rgba(0,0,0,0))]" />
        </div>

        {stage === "LANDING" && (
          <StageShell>
            <StageStatement
              eyebrow="RUTGERS-ONLY"
              title="FIRST MATCH RELEASE"
              subtitle="ACCESS RESTRICTED TO SCARLETMAIL."
            />
            <CountdownGate
              targetMs={initialRevealAtMs}
              serverNowMs={serverNowMs}
            />
            <StageAction label="REQUEST ACCESS CODE" onClick={() => setStage("AUTH_EMAIL")} />
            <TrustFooter />
          </StageShell>
        )}

        {stage === "AUTH_EMAIL" && (
          <StageShell>
            <StageStatement
              eyebrow="ACCESS RESTRICTED"
              title="SCARLETMAIL VERIFICATION"
              subtitle="REQUEST A SINGLE-USE CODE."
            />
            <StageCard>
              <label className="instruction block">
                SCARLETMAIL
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="netid@scarletmail.rutgers.edu"
                  className={`mt-3 w-full rounded-lg border bg-black/40 px-4 py-3 text-sm text-[var(--white-primary)] outline-none transition ${
                    showEmailWarning
                      ? "border-[var(--scarlet-primary)]"
                      : "border-white/10 focus:border-[var(--scarlet-primary)]"
                  }`}
                />
              </label>
              {showEmailWarning ? (
                <p className="instruction mt-3 text-[var(--scarlet-primary)]">
                  USE A VALID SCARLETMAIL ADDRESS.
                </p>
              ) : null}
            </StageCard>
            <StageAction
              label={sendState === "sending" ? "REQUESTING CODE" : "REQUEST ACCESS CODE"}
              onClick={triggerSendCode}
            />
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
              <div className="grid grid-cols-2 gap-3">
                {["Woman", "Man"].map((label) => {
                  const value = label.toLowerCase();
                  const active = gender === value;
                  return (
                    <button
                      key={label}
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
              <div className="grid grid-cols-2 gap-3">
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
              </div>
            </StageCard>
            <StageAction
              label="CONTINUE"
              onClick={() => setStage("SURVEY")}
              disabled={!canContinueIdentity}
            />
          </StageShell>
        )}

        {stage === "SURVEY" && (
          <StageShell>
            <StageStatement
              eyebrow="SURVEY"
              title="MATCH SIGNALS"
              subtitle="SUBMIT DIRECT RESPONSES."
            />
            <StageCard>
              {isSurveyFinishedUI ? (
                <p className="instruction text-center">RESPONSES LOCKED.</p>
              ) : (
                <>
                  <div className="mb-4 flex items-center justify-between">
                    <button
                      type="button"
                      className="instruction underline underline-offset-4"
                      onClick={() => {
                        if (surveyIndex === 0) {
                          setStage("IDENTITY");
                          return;
                        }
                        setSurveyIndex((prev) => Math.max(0, prev - 1));
                      }}
                    >
                      BACK
                    </button>
                    <span className="meta">
                      {surveyIndex + 1}/{surveyQuestions.length}
                    </span>
                  </div>
                  <p className="instruction">{currentQuestion.prompt}</p>
                  <div className="mt-4 grid gap-3">
                    {currentQuestion.options.map((option) => {
                      const active = selectedOption === option;
                      return (
                        <button
                          key={option}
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
                  {surveySubmitError ? (
                    <p className="instruction mt-4 text-[var(--scarlet-primary)]">
                      {surveySubmitError}
                    </p>
                  ) : null}
                </>
              )}
            </StageCard>
            <StageAction
              label={
                isSubmittingSurvey
                  ? "SUBMITTING"
                  : surveyIndex >= surveyQuestions.length - 1
                    ? "SUBMIT RESPONSES"
                    : "CONTINUE"
              }
              disabled={!selectedOption || isSubmittingSurvey}
              onClick={() => {
                if (isSubmittingSurvey) return;
                if (!selectedOption) return;
                const isLast = surveyIndex >= surveyQuestions.length - 1;
                if (isLast) {
                  void handleSurveySubmit();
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

        {stage === "WAITING_INITIAL" && (
          <StageShell>
            <StageStatement
              eyebrow="STATUS"
              title="INITIAL MATCH IN PROGRESS"
              subtitle="RESULTS RELEASE ON FIRST MATCH CLOCK."
            />
            <StageCard>
              {showClosedIntakeNotice ? (
                <p className="instruction text-[var(--scarlet-primary)]">
                  INTAKE CLOSED FOR CURRENT RUN.
                </p>
              ) : (
                <p className="instruction">
                  MATCH ENGINE IS PROCESSING VERIFIED RESPONSES.
                </p>
              )}
              {serverPhase === "SURVEY" && hasCompletedSurvey ? (
                <button
                  type="button"
                  className="instruction mt-4 underline underline-offset-4"
                  onClick={() => {
                    setSurveyIndex(0);
                    setStage("SURVEY");
                  }}
                >
                  EDIT RESPONSES
                </button>
              ) : null}
            </StageCard>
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

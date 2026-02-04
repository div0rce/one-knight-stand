"use client";

import { useEffect, useMemo, useState } from "react";
import { SURVEY_VERSION } from "@/lib/survey-contract";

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
  const hideLanding =
    stage === "SURVEY" ||
    stage === "WAITING_INITIAL" ||
    stage === "CONFIRMING" ||
    stage === "WAITING_FINAL" ||
    stage === "REVEALED_FINAL";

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
    <div className="min-h-screen bg-[#0b0d10] text-[#e8edf2]">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_center,_rgba(76,99,120,0.35),_rgba(11,13,16,0))]" />
          <div className="absolute bottom-0 right-0 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle_at_center,_rgba(189,124,66,0.25),_rgba(11,13,16,0))]" />
          <div className="absolute inset-0 bg-[linear-gradient(135deg,_rgba(255,255,255,0.02)_0%,_rgba(255,255,255,0)_60%)]" />
        </div>

        {!hideLanding && (
          <main className="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 py-16">
            <div className="max-w-2xl text-center">
              <p className="mb-6 text-xs uppercase tracking-[0.4em] text-[#8fa2b2]">
                Rutgers-only
              </p>
              <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
                One run. Real people. Zero spam.
              </h1>
              <p className="mt-4 text-base text-[#b7c2cc] sm:text-lg">
                A Rutgers-only matching night with a deterministic, no-drama sign
                in.
              </p>
              <div className="mt-8 flex flex-col items-center gap-4">
                <button
                  className="group inline-flex items-center justify-center rounded-full bg-[#f5b55f] px-6 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#1b1a17] transition hover:translate-y-[-1px] hover:bg-[#ffbf6b]"
                  onClick={() => setStage("AUTH_EMAIL")}
                >
                  Sign in with ScarletMail
                </button>
                <div className="flex flex-col items-center gap-2 text-xs text-[#8fa2b2]">
                  <span>Rutgers-only access</span>
                  <span>Single run, private, no browsing</span>
                  <span>OTP only. No magic links.</span>
                </div>
              </div>
            </div>
          </main>
        )}

        {(stage === "AUTH_EMAIL" ||
          stage === "AUTH_CODE" ||
          stage === "IDENTITY") && (
          <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/70 px-4">
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#11161c] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
              {stage === "AUTH_EMAIL" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      Sign in
                    </h2>
                    <p className="mt-1 text-sm text-[#8fa2b2]">
                      Rutgers-only access. We will never show a failure here.
                    </p>
                  </div>
                  <label className="block text-sm text-[#b7c2cc]">
                    ScarletMail
                    <input
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="netid@scarletmail.rutgers.edu"
                      className={`mt-2 w-full rounded-lg border bg-[#0b0f14] px-4 py-3 text-sm text-white outline-none transition ${
                        showEmailWarning
                          ? "border-[#ff6a6a]"
                          : "border-white/10 focus:border-[#f5b55f]"
                      }`}
                    />
                  </label>
                  {showEmailWarning && (
                    <p className="text-xs text-[#ff9a9a]">
                      Use your Rutgers ScarletMail address.
                    </p>
                  )}
                  <button
                    onClick={triggerSendCode}
                    className="w-full rounded-lg bg-[#f5b55f] py-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#1b1a17] transition hover:bg-[#ffbf6b]"
                  >
                    {sendState === "sending" ? "Sending..." : "Send code"}
                  </button>
                  <p className="text-xs text-[#8fa2b2]">
                    By continuing, you agree to receive a single-use code.
                  </p>
                </div>
              )}

              {stage === "AUTH_CODE" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      Enter your code
                    </h2>
                    <p className="mt-2 text-sm text-[#8fa2b2]">
                      If this is a valid Rutgers email, a code has been sent.
                    </p>
                    <p className="mt-1 text-xs text-[#b7c2cc]">
                      {normalizedEmail || "your ScarletMail inbox"}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <input
                      value={code}
                      onChange={(event) =>
                        setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      inputMode="numeric"
                      placeholder="------"
                      className="w-full rounded-lg border border-white/10 bg-[#0b0f14] px-4 py-4 text-center font-mono text-xl tracking-[0.6em] text-white outline-none focus:border-[#f5b55f]"
                    />
                    {verifyError && (
                      <p className="text-xs text-[#ff9a9a]">{verifyError}</p>
                    )}
                    <button
                      onClick={handleVerify}
                      className="w-full rounded-lg bg-white/10 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-white/20"
                    >
                      {verifyState === "verifying" ? "Verifying..." : "Verify"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#8fa2b2]">
                    <span>
                      Expires in{" "}
                      {expiresRemaining > 0
                        ? formatCountdown(expiresRemaining)
                        : "0:00"}
                    </span>
                    <button
                      className="text-xs text-[#f5b55f] disabled:text-[#546070]"
                      onClick={triggerSendCode}
                      disabled={!canResend}
                    >
                      {canResend
                        ? "Resend code"
                        : `Resend in ${formatCountdown(resendRemaining)}`}
                    </button>
                  </div>
                </div>
              )}

              {stage === "IDENTITY" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      About you
                    </h2>
                    <p className="mt-1 text-sm text-[#8fa2b2]">
                      Keep it simple. This shapes the match flow.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.3em] text-[#8fa2b2]">
                        I am
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-3">
                        {["Woman", "Man"].map((label) => {
                          const value = label.toLowerCase();
                          const active = gender === value;
                          return (
                            <button
                              key={label}
                              onClick={() => setGender(value)}
                              className={`rounded-lg border px-4 py-3 text-sm font-semibold uppercase tracking-[0.2em] transition ${
                                active
                                  ? "border-[#f5b55f] bg-[#1b1a17] text-[#f5b55f]"
                                  : "border-white/10 bg-transparent text-white hover:border-white/30"
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs uppercase tracking-[0.3em] text-[#8fa2b2]">
                        Interested in
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-[#0b0f14] px-4 py-3 text-sm text-white">
                          <input
                            type="checkbox"
                            checked={interestWomen}
                            onChange={(event) =>
                              setInterestWomen(event.target.checked)
                            }
                            className="h-4 w-4 accent-[#f5b55f]"
                          />
                          Women
                        </label>
                        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-[#0b0f14] px-4 py-3 text-sm text-white">
                          <input
                            type="checkbox"
                            checked={interestMen}
                            onChange={(event) =>
                              setInterestMen(event.target.checked)
                            }
                            className="h-4 w-4 accent-[#f5b55f]"
                          />
                          Men
                        </label>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setStage("SURVEY")}
                    disabled={!canContinueIdentity}
                    className="w-full rounded-lg bg-[#f5b55f] py-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#1b1a17] transition disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8fa2b2]"
                  >
                    Continue
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {stage === "SURVEY" && (
          <section className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-[#8fa2b2]">
              Survey
            </p>
            <p className="mt-2 text-sm text-[#b7c2cc]">
              We will keep it short. Answer honestly.
            </p>
            <div className="mt-8 w-full rounded-2xl border border-white/10 bg-[#11161c] p-6 text-left">
              {isSurveyFinishedUI ? (
                <div className="text-center">
                  <p className="text-sm text-[#8fa2b2]">
                    Done. Thanks for answering.
                  </p>
                  <p className="mt-2 text-xs text-[#546070]">
                    We will use this to personalize your match.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-4 flex items-center justify-between">
                    <button
                      type="button"
                      aria-label="Back"
                      title="Back"
                      className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-white transition hover:border-white/40"
                      onClick={() => {
                        if (surveyIndex === 0) {
                          setStage("IDENTITY");
                          return;
                        }
                        setSurveyIndex((prev) => Math.max(0, prev - 1));
                      }}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path d="M15 18l-6-6 6-6" />
                      </svg>
                      <span className="text-xs uppercase tracking-[0.2em] text-[#e8edf2]">
                        Back
                      </span>
                    </button>
                    <span className="text-xs tracking-[0.2em] text-[#546070]">
                      {surveyIndex + 1} / {surveyQuestions.length}
                    </span>
                  </div>
                  <p className="text-sm text-[#8fa2b2]">
                    {currentQuestion.prompt}
                  </p>
                  <div className="mt-4 grid gap-3">
                    {currentQuestion.options.map((option) => {
                      const active = selectedOption === option;
                      return (
                        <button
                          key={option}
                          onClick={() => setSelectedOption(option)}
                          className={`w-full rounded-lg border px-4 py-3 text-sm text-white transition ${
                            active
                              ? "border-[#f5b55f] bg-[#1b1a17]"
                              : "border-white/10 hover:border-[#f5b55f]"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-6 flex flex-col gap-3">
                    <button
                      className="w-full rounded-lg bg-[#f5b55f] py-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#1b1a17] transition disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8fa2b2]"
                      disabled={!selectedOption || isSubmittingSurvey}
                      onClick={() => {
                        if (isSubmittingSurvey) return;
                        if (!selectedOption) return;
                        const isLast =
                          surveyIndex >= surveyQuestions.length - 1;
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
                    >
                      {surveyIndex >= surveyQuestions.length - 1
                        ? "Finish"
                        : "Next"}
                    </button>
                    {surveySubmitError && (
                      <p className="text-xs text-[#ff9a9a]">
                        {surveySubmitError}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {stage === "WAITING_INITIAL" && (
          <section className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-[#8fa2b2]">
              Status
            </p>
            {showClosedIntakeNotice && (
              <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-[#11161c] px-6 py-4 text-left">
                <p className="text-sm font-semibold text-white">
                  Intake is closed.
                </p>
                <p className="text-xs text-[#8fa2b2]">
                  This round has already moved into matching.
                </p>
                <p className="text-xs text-[#8fa2b2]">
                  You’ll be able to participate in the next run.
                </p>
              </div>
            )}
            {serverPhase === "SURVEY" && hasCompletedSurvey && (
              <button
                className="mt-4 w-full max-w-sm rounded-lg border border-white/10 px-4 py-3 text-xs uppercase tracking-[0.2em] text-white transition hover:border-white/40"
                onClick={() => {
                  setSurveyIndex(0);
                  setStage("SURVEY");
                }}
              >
                Edit responses
              </button>
            )}
            <h2 className="mt-4 text-3xl font-semibold text-white">
              Matching in progress.
            </h2>
            <p className="mt-4 text-sm text-[#b7c2cc]">
              Your initial match unlocks Feb 12.
            </p>
            <p className="mt-2 text-sm text-[#b7c2cc]">
              You’ll have time to confirm before final matching on Feb 14.
            </p>
          </section>
        )}

        {stage === "CONFIRMING" && (
          <section className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-[#8fa2b2]">
              Initial Match
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-white">
              Your initial match is revealed.
            </h2>
            <p className="mt-3 text-sm text-[#b7c2cc]">
              Confirm if you want to continue toward a final match.
            </p>
            <p className="mt-2 text-xs text-[#8fa2b2]">
              Confirmed intent authorizes inclusion in final matching; it does
              not guarantee a final match.
            </p>
            <button
              disabled={isConfirmed || isConfirming}
              aria-disabled={isConfirmed || isConfirming}
              onClick={handleConfirmInterest}
              className={`mt-8 w-full max-w-sm rounded-lg border border-white/10 px-4 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-white transition ${
                isConfirmed || isConfirming
                  ? "cursor-not-allowed opacity-70"
                  : "hover:border-[#f5b55f]"
              }`}
            >
              {isConfirmed
                ? "Confirmed"
                : isConfirming
                  ? "Confirming..."
                  : "Confirm Interest"}
            </button>
            {confirmError && (
              <p className="mt-3 text-xs text-[#ff9a9a]">{confirmError}</p>
            )}
          </section>
        )}

        {stage === "WAITING_FINAL" && (
          <section className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-[#8fa2b2]">
              Status
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-white">
              Final matching in progress.
            </h2>
            <p className="mt-3 text-sm text-[#b7c2cc]">
              We are finalizing mutually confirmed pairs.
            </p>
          </section>
        )}

        {stage === "REVEALED_FINAL" && (
          <section className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-[#8fa2b2]">
              Final Match
            </p>
            {revealLoading ? (
              <>
                <h2 className="mt-4 text-3xl font-semibold text-white">
                  Final result loading.
                </h2>
                <p className="mt-3 text-sm text-[#b7c2cc]">
                  Fetching your final match now.
                </p>
              </>
            ) : revealError ? (
              <>
                <h2 className="mt-4 text-3xl font-semibold text-white">
                  Final result unavailable.
                </h2>
                <p className="mt-3 text-sm text-[#ff9a9a]">{revealError}</p>
              </>
            ) : revealMatchedEmail ? (
              <>
                <h2 className="mt-4 text-3xl font-semibold text-white">
                  Your final match is revealed.
                </h2>
                <p className="mt-3 text-sm text-[#b7c2cc]">
                  {revealMatchedEmail}
                </p>
              </>
            ) : revealEligible === false ? (
              <>
                <h2 className="mt-4 text-3xl font-semibold text-white">
                  Final matching complete.
                </h2>
                <p className="mt-3 text-sm text-[#b7c2cc]">
                  You were not included in this final run.
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-4 text-3xl font-semibold text-white">
                  Final matching complete.
                </h2>
                <p className="mt-3 text-sm text-[#b7c2cc]">
                  No mutual final match was found for this run.
                </p>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

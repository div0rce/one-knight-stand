"use client";

export const dynamic = "force-dynamic";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { StageAction } from "@/components/stage/StageAction";
import { StageCard } from "@/components/stage/StageCard";
import { StageShell } from "@/components/stage/StageShell";
import { StageStatement } from "@/components/stage/StageStatement";
import { readIntakeIdentityDraft } from "@/lib/intake-draft";
import {
  isRelationshipGoal,
  relationshipGoalLabel,
  type RelationshipGoal,
} from "@/lib/relationship-goals";
import { SURVEY_VERSION } from "@/lib/survey-contract";
import {
  surveyIdSet,
  surveyQuestions,
  type SurveyAnswerMap,
  type SurveyId,
  type SurveyOption,
} from "@/lib/survey-questions";

function normalizeSurveyAnswers(raw: unknown) {
  if (!raw || typeof raw !== "object") return null;
  const next: SurveyAnswerMap = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== "string" && typeof value !== "number") continue;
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
      next[surveyQuestions[index].id] = value as SurveyOption;
    }
  }
  return next;
}

export default function SurveyPage() {
  const router = useRouter();
  const [openReviewOnLoad, setOpenReviewOnLoad] = useState(false);
  const [reviewParamReady, setReviewParamReady] = useState(false);
  const [gender, setGender] = useState("");
  const [interestWomen, setInterestWomen] = useState(false);
  const [interestMen, setInterestMen] = useState(false);
  const [interestNonBinary, setInterestNonBinary] = useState(false);
  const [relationshipGoal, setRelationshipGoal] = useState<RelationshipGoal | null>(null);
  const [surveyIndex, setSurveyIndex] = useState(0);
  const [surveyAnswers, setSurveyAnswers] = useState<SurveyAnswerMap>({});
  const [surveySubmitError, setSurveySubmitError] = useState<string | null>(null);
  const [isSubmittingSurvey, setIsSubmittingSurvey] = useState(false);
  const [selectedOption, setSelectedOption] = useState<SurveyOption | null>(null);
  const [loadedStatus, setLoadedStatus] = useState(false);
  const [hasCompletedSurvey, setHasCompletedSurvey] = useState(false);
  const [isEditingFromReview, setIsEditingFromReview] = useState(false);

  const surveyMeasureRef = useRef<HTMLDivElement | null>(null);
  const [surveyQuestionMinHeights, setSurveyQuestionMinHeights] = useState<{
    categorical: number;
    likert: number;
  }>({
    categorical: 420,
    likert: 300,
  });
  const [surveyPromptMinHeights, setSurveyPromptMinHeights] = useState<{
    categorical: number;
    likert: number;
  }>({
    categorical: 0,
    likert: 0,
  });
  const [surveyOptionsMinHeights, setSurveyOptionsMinHeights] = useState<{
    categorical: number;
    likert: number;
  }>({
    categorical: 0,
    likert: 0,
  });

  const currentQuestion = surveyQuestions[surveyIndex];
  const isSurveyReview = surveyIndex >= surveyQuestions.length;
  const selectedInterests = [
    interestWomen ? "Women" : null,
    interestMen ? "Men" : null,
    interestNonBinary ? "Non-binary" : null,
  ].filter((value): value is string => value !== null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    setOpenReviewOnLoad(params.get("review") === "1");
    setReviewParamReady(true);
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
    if (!reviewParamReady) return;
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

        if (phaseData?.phase !== "SURVEY") {
          router.replace("/");
          return;
        }

        if (statusData?.completed && !openReviewOnLoad) {
          setHasCompletedSurvey(true);
          router.replace("/initial");
          return;
        }
        setHasCompletedSurvey(Boolean(statusData?.completed));

        if (typeof statusData?.gender === "string") {
          setGender(statusData.gender);
        }
        if (statusData?.interests) {
          setInterestMen(Boolean(statusData.interests.men));
          setInterestWomen(Boolean(statusData.interests.women));
          setInterestNonBinary(Boolean(statusData.interests.nonBinary));
        }
        if (isRelationshipGoal(statusData?.relationshipGoal)) {
          setRelationshipGoal(statusData.relationshipGoal);
        }
        const normalized = normalizeSurveyAnswers(statusData?.surveyAnswers);
        if (normalized) {
          setSurveyAnswers(normalized);
        }

        if (typeof statusData?.gender !== "string") {
          const draft = readIntakeIdentityDraft();
          if (!draft) {
            router.replace("/intake");
            return;
          }
          setGender(draft.gender);
          setInterestMen(draft.interests.men);
          setInterestWomen(draft.interests.women);
          setInterestNonBinary(draft.interests.nonBinary);
          setRelationshipGoal(draft.relationshipGoal);
        }

        setLoadedStatus(true);
      } catch {
        if (!active) return;
        router.replace("/access");
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [router, openReviewOnLoad, reviewParamReady]);

  useEffect(() => {
    if (!loadedStatus) return;
    if (isSurveyReview) {
      setSelectedOption(null);
      setIsEditingFromReview(false);
      return;
    }
    setSelectedOption(surveyAnswers[currentQuestion.id] ?? null);
  }, [loadedStatus, isSurveyReview, surveyAnswers, currentQuestion]);

  useEffect(() => {
    if (!loadedStatus) return;
    if (!openReviewOnLoad) return;
    setSurveyIndex(surveyQuestions.length);
  }, [loadedStatus, openReviewOnLoad]);

  useEffect(() => {
    const measureSurveyQuestionHeights = () => {
      const root = surveyMeasureRef.current;
      if (!root) return;
      const measureNodes = Array.from(
        root.querySelectorAll<HTMLElement>("[data-survey-measure]"),
      );
      const promptNodes = Array.from(
        root.querySelectorAll<HTMLElement>("[data-survey-prompt]"),
      );
      const optionsNodes = Array.from(
        root.querySelectorAll<HTMLElement>("[data-survey-options]"),
      );

      const questionHeights = {
        categorical: 0,
        likert: 0,
      };
      for (const node of measureNodes) {
        const type = node.dataset.questionType;
        const height = node.offsetHeight;
        if (type === "likert") {
          questionHeights.likert = Math.max(questionHeights.likert, height);
        } else {
          questionHeights.categorical = Math.max(questionHeights.categorical, height);
        }
      }

      const promptHeights = {
        categorical: 0,
        likert: 0,
      };
      for (const node of promptNodes) {
        const type = node.dataset.questionType;
        const height = node.offsetHeight;
        if (type === "likert") {
          promptHeights.likert = Math.max(promptHeights.likert, height);
        } else {
          promptHeights.categorical = Math.max(promptHeights.categorical, height);
        }
      }

      const optionsHeights = {
        categorical: 0,
        likert: 0,
      };
      for (const node of optionsNodes) {
        const type = node.dataset.questionType;
        const height = node.offsetHeight;
        if (type === "likert") {
          optionsHeights.likert = Math.max(optionsHeights.likert, height);
        } else {
          optionsHeights.categorical = Math.max(optionsHeights.categorical, height);
        }
      }

      setSurveyQuestionMinHeights({
        categorical:
          questionHeights.categorical > 0 ? questionHeights.categorical : 420,
        likert: questionHeights.likert > 0 ? questionHeights.likert : 300,
      });
      setSurveyPromptMinHeights({
        categorical: promptHeights.categorical,
        likert: promptHeights.likert,
      });
      setSurveyOptionsMinHeights({
        categorical: optionsHeights.categorical,
        likert: optionsHeights.likert,
      });
    };

    measureSurveyQuestionHeights();
    const frameId = window.requestAnimationFrame(measureSurveyQuestionHeights);
    const fontsReadyPromise = document.fonts?.ready
      .then(() => {
        measureSurveyQuestionHeights();
      })
      .catch(() => {});
    window.addEventListener("resize", measureSurveyQuestionHeights);
    return () => {
      window.cancelAnimationFrame(frameId);
      void fontsReadyPromise;
      window.removeEventListener("resize", measureSurveyQuestionHeights);
    };
  }, []);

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
      router.replace("/initial");
    } catch {
      setSurveySubmitError("Failed to save survey.");
      setIsSubmittingSurvey(false);
    }
  };

  if (!loadedStatus) {
    return (
      <StageShell>
        <StageStatement
          title="MATCH SIGNALS"
          subtitle="LOADING SURVEY."
        />
      </StageShell>
    );
  }

  return (
    <StageShell>
      <div
        ref={surveyMeasureRef}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[10000px] top-0 w-[min(calc(100vw-6rem),45rem)] opacity-0"
      >
        {surveyQuestions.map((question) => (
          <div
            key={question.id}
            data-survey-measure
            data-question-type={question.type}
            className="space-y-4"
          >
            <p
              data-survey-prompt
              data-question-type={question.type}
              className="text-[var(--white-muted)] font-medium leading-relaxed opacity-90"
            >
              {question.prompt}
            </p>
            {question.type === "likert" ? (
              <div data-survey-options data-question-type={question.type} className="mt-4">
                <div className="flex w-full items-center justify-between">
                  {question.options.map((option) => (
                    <div
                      key={`${question.id}-${option}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-sm font-semibold"
                    >
                      {option}
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between text-[9px] uppercase tracking-[0.05em] text-[var(--white-muted)] opacity-75">
                  <span>Strongly disagree</span>
                  <span>Strongly agree</span>
                </div>
              </div>
            ) : (
              <div data-survey-options data-question-type={question.type} className="grid gap-3">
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
                router.replace(hasCompletedSurvey ? "/" : "/intake");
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
              <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
                <div className="flex items-center justify-between">
                  <p className="meta text-[10px]">INTAKE · GENDER</p>
                  <button
                    type="button"
                    aria-label="Edit intake gender"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)]"
                    onClick={() => {
                      router.push("/intake?review=1");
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
                <p className="instruction mt-2 text-[var(--scarlet-primary)]">
                  {gender ? gender.toUpperCase() : "UNANSWERED"}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
                <div className="flex items-center justify-between">
                  <p className="meta text-[10px]">INTAKE · INTERESTS</p>
                  <button
                    type="button"
                    aria-label="Edit intake interests"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)]"
                    onClick={() => {
                      router.push("/intake?review=1");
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
                <p className="instruction mt-2 text-[var(--scarlet-primary)]">
                  {selectedInterests.length > 0
                    ? selectedInterests.join(", ").toUpperCase()
                    : "UNANSWERED"}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2">
                <div className="flex items-center justify-between">
                  <p className="meta text-[10px]">INTAKE · RELATIONSHIP GOAL</p>
                  <button
                    type="button"
                    aria-label="Edit intake relationship goal"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 text-[var(--white-muted)] transition hover:border-white/35 hover:text-[var(--white-primary)]"
                    onClick={() => {
                      router.push("/intake?review=1&step=goals");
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
                <p className="instruction mt-2 text-[var(--scarlet-primary)]">
                  {relationshipGoal
                    ? relationshipGoalLabel(relationshipGoal).toUpperCase()
                    : "UNANSWERED"}
                </p>
              </div>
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
                        setIsEditingFromReview(true);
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
            className="flex h-full flex-col"
            style={
              (currentQuestion.type === "likert"
                ? surveyQuestionMinHeights.likert
                : surveyQuestionMinHeights.categorical) > 0
                ? {
                    minHeight: `${
                      currentQuestion.type === "likert"
                        ? surveyQuestionMinHeights.likert
                        : surveyQuestionMinHeights.categorical
                    }px`,
                  }
                : undefined
            }
          >
            <div
              style={
                (currentQuestion.type === "likert"
                  ? surveyPromptMinHeights.likert
                  : surveyPromptMinHeights.categorical) > 0
                  ? {
                      minHeight: `${
                        currentQuestion.type === "likert"
                          ? surveyPromptMinHeights.likert
                          : surveyPromptMinHeights.categorical
                      }px`,
                    }
                  : undefined
              }
            >
              <p className="text-[var(--white-muted)] font-medium leading-relaxed opacity-90">
                {currentQuestion.prompt}
              </p>
            </div>
            {currentQuestion.type === "likert" ? (
              <div
                className="mt-4 flex flex-1 flex-col justify-center"
                style={
                  surveyOptionsMinHeights.likert > 0
                    ? { minHeight: `${surveyOptionsMinHeights.likert}px` }
                    : undefined
                }
              >
                <div className="flex w-full items-center justify-between">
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
                <div className="mt-2 flex items-center justify-between text-[9px] uppercase tracking-[0.05em] text-[var(--white-muted)] opacity-75">
                  <span>Strongly disagree</span>
                  <span>Strongly agree</span>
                </div>
              </div>
            ) : (
              <div
                className="mt-4 flex flex-1 flex-col justify-center gap-3"
                style={
                  surveyOptionsMinHeights.categorical > 0
                    ? { minHeight: `${surveyOptionsMinHeights.categorical}px` }
                    : undefined
                }
              >
                {currentQuestion.options.map((option) => {
                  const active = selectedOption === option;
                  return (
                    <button
                      key={`${currentQuestion.id}-${option}`}
                      type="button"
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
      {!isSurveyReview && isEditingFromReview ? (
        <button
          type="button"
          className="instruction mt-4 underline underline-offset-4"
          onClick={() => {
            setSurveyIndex(surveyQuestions.length);
            setSelectedOption(null);
            setIsEditingFromReview(false);
          }}
        >
          REVIEW ALL ANSWERS
        </button>
      ) : null}
    </StageShell>
  );
}

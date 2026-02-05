"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { StageAction } from "@/components/stage/StageAction";
import { StageCard } from "@/components/stage/StageCard";
import { StageShell } from "@/components/stage/StageShell";

const RESEND_COOLDOWN_MS = 60_000;
const OTP_TTL_MS = 10 * 60_000;

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export default function AccessPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sendState, setSendState] = useState<"idle" | "sending" | "sent">("idle");
  const [step, setStep] = useState<"email" | "code">("email");
  const [code, setCode] = useState("");
  const [verifyState, setVerifyState] = useState<"idle" | "verifying">("idle");
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [cooldownEndsAt, setCooldownEndsAt] = useState<number | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendRemaining, setResendRemaining] = useState(0);
  const [expiresRemaining, setExpiresRemaining] = useState(0);

  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);
  const isScarletmailEmail = normalizedEmail.endsWith("@scarletmail.rutgers.edu");
  const showEmailWarning = email.length > 0 && !isScarletmailEmail;

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.authenticated) return;
        fetch("/api/intake/status")
          .then((res) => res.json())
          .then(async (status) => {
            if (!active) return;
            if (!status?.completed) {
              router.replace("/intake");
              return;
            }

            try {
              const phaseRes = await fetch("/api/match/state", { cache: "no-store" });
              const phaseData = await phaseRes.json();
              if (!active) return;
              if (phaseData?.phase === "SURVEY" || phaseData?.phase === "WAITING_INITIAL") {
                router.replace("/initial");
                return;
              }
            } catch {
              // Fall through to home on phase lookup failure.
            }

            if (!active) return;
            router.replace("/");
          })
          .catch(() => {
            if (!active) return;
            router.replace("/intake");
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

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
    if (!isScarletmailEmail || sendState === "sending") return;
    setSendState("sending");
    setVerifyError(null);
    setStep("code");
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
      // Intentionally silent to keep auth endpoint non-enumerable.
    } finally {
      setSendState("sent");
    }
  };

  const handleVerify = async () => {
    if (verifyState === "verifying") return;
    setVerifyState("verifying");
    setVerifyError(null);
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
      router.replace("/intake");
      router.refresh();
    } catch {
      setVerifyError("Network error. Try again.");
      setVerifyState("idle");
    }
  };

  const canResend = resendRemaining <= 0;

  return (
    <StageShell className="py-16">
      <div className="w-full max-w-xl space-y-10">
        <div className="text-center">
          <Image
            src="/knight-watermark.svg"
            alt=""
            aria-hidden="true"
            width={112}
            height={112}
            className="mx-auto w-28 select-none opacity-[0.18]"
          />
        </div>

        {step === "email" ? (
          <>
            <div className="space-y-4 text-center">
              <h1 className="headline whitespace-nowrap !text-[clamp(1.15rem,6.4vw,3rem)]">
                ACCESS RESTRICTED
              </h1>
              <p className="instruction text-sm uppercase tracking-[0.14em] opacity-80">
                SCARLETMAIL VERIFICATION REQUIRED
              </p>
              <p className="instruction mx-auto max-w-lg leading-relaxed">
                Request a single-use code to verify your Rutgers ScarletMail and begin your
                match-run.
              </p>
            </div>

            <form
              className="mx-auto w-full max-w-md space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void triggerSendCode();
              }}
            >
              <div>
                <input
                  aria-label="ScarletMail"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="yourname@scarletmail.rutgers.edu"
                  className={`w-full rounded-lg border bg-black/40 px-4 py-3 text-sm text-[var(--white-primary)] outline-none transition focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 ${
                    showEmailWarning
                      ? "border-[var(--scarlet-primary)] focus:border-[var(--scarlet-primary)]"
                    : "border-white/20 focus:border-[var(--scarlet-primary)]"
                  }`}
                />
                <p
                  className={`mt-1 text-[10px] uppercase tracking-[0.08em] text-[var(--scarlet-primary)] ${
                    showEmailWarning ? "opacity-100" : "opacity-0"
                  }`}
                  aria-hidden={!showEmailWarning}
                >
                  * Use a valid ScarletMail address.
                </p>
              </div>
              <button
                type="submit"
                className="w-full rounded-full bg-[var(--scarlet-primary)] px-6 py-3 text-sm font-semibold uppercase tracking-[0.24em] text-[var(--white-primary)] transition hover:bg-[var(--scarlet-dim)] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={sendState === "sending" || !isScarletmailEmail}
              >
                {sendState === "sending" ? "REQUESTING CODE" : "REQUEST ACCESS CODE"}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="space-y-4 text-center">
              <h1 className="headline text-4xl sm:text-5xl">CONFIRM ACCESS</h1>
              <p className="instruction text-sm uppercase tracking-[0.14em] opacity-80">
                ENTER THE SIX-DIGIT CODE
              </p>
            </div>

            <StageCard>
              <button
                type="button"
                className="instruction mb-4 inline-flex underline underline-offset-4 opacity-80 hover:opacity-100"
                onClick={() => router.replace("/")}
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
                <p className="instruction mt-3 text-[var(--scarlet-primary)]">{verifyError}</p>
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
          </>
        )}

        <div className="flex justify-center gap-6 text-sm opacity-70">
          <Link className="instruction underline-offset-4 hover:underline" href="/about">
            ABOUT
          </Link>
          <Link className="instruction underline-offset-4 hover:underline" href="/privacy">
            PRIVACY
          </Link>
        </div>
      </div>
    </StageShell>
  );
}

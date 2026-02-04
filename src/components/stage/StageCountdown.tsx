"use client";

import { useEffect, useRef, useState } from "react";

type StageCountdownProps = {
  targetMs: number;
  serverNowMs: number;
};

function splitCountdown(remainingMs: number) {
  const clamped = Math.max(0, remainingMs);
  const days = Math.floor(clamped / 86_400_000);
  const hours = Math.floor((clamped % 86_400_000) / 3_600_000);
  const minutes = Math.floor((clamped % 3_600_000) / 60_000);
  const seconds = Math.floor((clamped % 60_000) / 1_000);
  const milliseconds = clamped % 1_000;
  return {
    days,
    hours,
    minutes,
    seconds,
    milliseconds,
  };
}

function padTwo(value: number) {
  return value.toString().padStart(2, "0");
}

function padMsTwo(value: number) {
  return Math.floor(value / 10)
    .toString()
    .padStart(2, "0");
}

export function StageCountdown({ targetMs, serverNowMs }: StageCountdownProps) {
  const [clientNowMs, setClientNowMs] = useState(() => Date.now());
  const safeTargetMs = Number.isFinite(targetMs) ? targetMs : 0;
  const safeServerNowMs = Number.isFinite(serverNowMs)
    ? serverNowMs
    : clientNowMs;
  const offsetRef = useRef<number | null>(null);
  if (offsetRef.current === null) {
    offsetRef.current = safeServerNowMs - clientNowMs;
  }

  useEffect(() => {
    const id = setInterval(() => setClientNowMs(Date.now()), 33);
    return () => clearInterval(id);
  }, []);

  const trueNowMs = clientNowMs + offsetRef.current;
  const remainingMs = Math.max(0, safeTargetMs - trueNowMs);
  const { days, hours, minutes, seconds, milliseconds } = splitCountdown(remainingMs);

  if (remainingMs <= 0) {
    return <p className="emphasis mt-8">FIRST MATCH IS LIVE</p>;
  }

  return (
    <div className="mt-8 w-full max-w-3xl rounded-2xl border border-white/10 bg-[var(--black-soft)]/70 p-5">
      <p className="meta mb-5 text-center">RELEASE COUNTDOWN</p>
      <div className="grid grid-cols-5 gap-2 text-center sm:gap-4">
        <div>
          <p className="headline text-3xl sm:text-4xl">{days}</p>
          <p className="meta mt-1 text-[10px] sm:text-xs">DAYS</p>
        </div>
        <div>
          <p className="headline text-3xl sm:text-4xl">{padTwo(hours)}</p>
          <p className="meta mt-1 text-[10px] sm:text-xs">HOURS</p>
        </div>
        <div>
          <p className="headline text-3xl sm:text-4xl">{padTwo(minutes)}</p>
          <p className="meta mt-1 text-[10px] sm:text-xs">MINUTES</p>
        </div>
        <div>
          <p className="headline text-3xl sm:text-4xl">{padTwo(seconds)}</p>
          <p className="meta mt-1 text-[10px] sm:text-xs">SECONDS</p>
        </div>
        <div>
          <p className="headline text-3xl sm:text-4xl">{padMsTwo(milliseconds)}</p>
          <p className="meta mt-1 text-[10px] sm:text-xs">MS</p>
        </div>
      </div>
    </div>
  );
}

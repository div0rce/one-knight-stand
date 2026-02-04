const SCHEDULE_KEYS = [
  "MATCH_SURVEY_CLOSE_AT",
  "MATCH_INITIAL_REVEAL_AT",
  "MATCH_CONFIRM_CLOSE_AT",
  "MATCH_FINAL_REVEAL_AT",
] as const;

export type Phase =
  | "SURVEY"
  | "WAITING_INITIAL"
  | "CONFIRMING"
  | "WAITING_FINAL"
  | "REVEALED_FINAL";

type Schedule = Record<(typeof SCHEDULE_KEYS)[number], number>;

function parseDateFromEnv(key: (typeof SCHEDULE_KEYS)[number]) {
  const raw = process.env[key];
  if (!raw) return null;
  const timestamp = Date.parse(raw);
  if (Number.isNaN(timestamp)) return null;
  return timestamp;
}

function loadSchedule(): Schedule {
  const schedule = {} as Schedule;
  for (const key of SCHEDULE_KEYS) {
    const timestamp = parseDateFromEnv(key);
    if (!timestamp) {
      throw new Error(`Schedule misconfigured: ${key}`);
    }
    schedule[key] = timestamp;
  }
  return schedule;
}

const cachedSchedule: { value?: Schedule } = {};

function getScheduleOrThrow(): Schedule {
  if (!cachedSchedule.value) {
    cachedSchedule.value = loadSchedule();
  }
  return cachedSchedule.value;
}

export function getPhaseOrThrow(now: number): Phase {
  const schedule = getScheduleOrThrow();
  if (now < schedule.MATCH_SURVEY_CLOSE_AT) return "SURVEY";
  if (now < schedule.MATCH_INITIAL_REVEAL_AT) return "WAITING_INITIAL";
  if (now < schedule.MATCH_CONFIRM_CLOSE_AT) return "CONFIRMING";
  if (now < schedule.MATCH_FINAL_REVEAL_AT) return "WAITING_FINAL";
  return "REVEALED_FINAL";
}

export function getInitialRevealAtMsOrThrow() {
  return getScheduleOrThrow().MATCH_INITIAL_REVEAL_AT;
}

export const MATCH_RUN_ID_MISSING_ERROR = "MATCH_RUN_ID not configured";
const DEFAULT_RESET_MIN_AGE_MS = 60_000;

export function getMatchRunId() {
  const runId = process.env.MATCH_RUN_ID?.trim();
  if (!runId) return null;
  return runId;
}

export function getResetMinAgeMs() {
  const raw = process.env.MATCH_RESET_MIN_AGE_MS;
  if (!raw) return DEFAULT_RESET_MIN_AGE_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_RESET_MIN_AGE_MS;
  return Math.floor(parsed);
}

export function getMatchAdminToken() {
  const token = process.env.MATCH_ADMIN_TOKEN?.trim();
  if (!token) return null;
  return token;
}

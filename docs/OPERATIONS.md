# Operations Guide

## Environment Checklist

Required variables:

- `DATABASE_URL`
- `DATABASE_AUTH_TOKEN`
- `REDIS_URL`
- `SESSION_SECRET`
- `OTP_SALT`
- `GMAIL_USER`
- `GMAIL_APP_PASSWORD`
- `MATCH_SURVEY_CLOSE_AT`
- `MATCH_INITIAL_REVEAL_AT`
- `NEXT_PUBLIC_MATCH_INITIAL_REVEAL_AT` (must mirror `MATCH_INITIAL_REVEAL_AT`)
- `MATCH_CONFIRM_CLOSE_AT`
- `MATCH_FINAL_REVEAL_AT`
- `MATCH_RUN_ID`

Optional:

- `MATCH_RESET_MIN_AGE_MS` (default `60000`)
- `ADMIN_SESSION_MAX_AGE_SECONDS` (default `1800`)
- `MATCH_ADMIN_TOKEN` (legacy admin bridge)
- `TRUST_PROXY=1` (if non-Vercel trusted proxy)

## Bring-Up Procedure

1. Install deps:
```bash
npm install
```

2. Apply migrations (Turso):
```bash
npm run db:migrate
```

3. Verify tables in Turso:
```bash
turso db shell one-knight-stand
.tables
```

4. Start app:
```bash
npm run dev
```

## Admin User Seeding

```sql
INSERT OR REPLACE INTO admin_users
  (email, role, is_active, added_by, added_at)
VALUES
  ('admin@scarletmail.rutgers.edu', 'admin', 1, 'bootstrap', strftime('%s','now')*1000);
```

Run it inside:

```bash
turso db shell one-knight-stand
```

## Phase Sanity Check

```bash
curl -s "$BASE/api/match/state"
```

If phase is unexpected, fix schedule env values before running functional tests.

## Materialization Runbook

1. Ensure phase is `WAITING_FINAL` or `REVEALED_FINAL`.
2. Ensure intended confirmed participant set is stable.
3. Call materialize as admin principal.
4. Persist response artifacts (`runId`, `participantHash`, `pairs`, `materializedAt`).
5. Verify run report and audit trail.

## Recovery: Stale Incomplete Lock

If run is stuck with `is_complete = 0` and stale beyond threshold:

```bash
curl -X DELETE "$BASE/api/admin/match/reset" \
  -H "x-reset-confirm: $MATCH_RUN_ID" \
  -H "Cookie: session=<admin-session-cookie>"
```

Reset is blocked for completed runs.

## Redis Outage Expectations

- `send-code`: still returns `200 { ok: true }`, OTP issuance skipped.
- `verify-code`: returns `503`.

## Release Evidence Bundle

Capture after pre-release validation:

```bash
git rev-parse HEAD
turso db shell one-knight-stand <<'SQL'
SELECT count(*) FROM audit_events;
SELECT created_at,event_type FROM audit_events ORDER BY created_at DESC LIMIT 20;
SQL
```

## Hard Gate

Use `docs/m3-prod-ready-gate.md` as go/no-go authority for production readiness.

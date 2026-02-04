# Milestone 3 Prod-Ready Gate

This checklist is a strict go/no-go gate. Do not declare production readiness until all mandatory checks pass.

## Mandatory Gate 1 — Session + DB Admin Path

Goal: prove admin operations succeed without legacy token fallback.

1. Seed active admin in `admin_users`.
2. Login via OTP to establish session cookie.
3. Call `POST /api/admin/match/materialize` **without** `x-admin-token`.
4. Expect `200` success (`materialized:true` or `alreadyMaterialized:true`).
5. Verify audit metadata includes `authSource:"session"`.

SQL verification:

```sql
SELECT event_type, metadata, created_at
FROM audit_events
WHERE event_type LIKE 'ADMIN_MATERIALIZE_%'
ORDER BY created_at DESC
LIMIT 10;
```

## Mandatory Gate 2 — Secrets Hygiene

Validate before smoke tests:

- `SESSION_SECRET` random, >= 32 bytes entropy
- `OTP_SALT` random, >= 16 bytes entropy
- `GMAIL_APP_PASSWORD` valid with real inbox delivery

Shell checks:

```bash
test -n "$SESSION_SECRET"
test -n "$OTP_SALT"
test -n "$GMAIL_APP_PASSWORD"
printf "%s" "$SESSION_SECRET" | wc -c   # >= 32
printf "%s" "$OTP_SALT" | wc -c         # >= 16
```

## Mandatory Gate 3 — Phase/Schedule Sanity First

Verify current phase before any functional smoke:

```bash
curl -s "$BASE/api/match/state"
```

If phase is wrong, stop and fix schedule env values:

- `MATCH_SURVEY_CLOSE_AT`
- `MATCH_INITIAL_REVEAL_AT`
- `MATCH_CONFIRM_CLOSE_AT`
- `MATCH_FINAL_REVEAL_AT`

## Mandatory Gate 4 — Redis Outage Contract

### send-code outage behavior

1. Stop Redis.
2. Call `POST /api/auth/send-code` with Rutgers email.
3. Expect `200 {"ok":true}`.
4. Assert no active OTP key exists in the correct namespace:

```bash
ENV_NS="${VERCEL_ENV:-${NODE_ENV:-dev}}"
EMAIL_NORM="$(echo 'user@scarletmail.rutgers.edu' | tr '[:upper:]' '[:lower:]' | xargs)"
redis-cli GET "oks:${ENV_NS}:otp:active:${EMAIL_NORM}"
# Expect: (nil)
```

### verify-code outage behavior

Call verify with any payload (state-independent):

```bash
curl -i -X POST "$BASE/api/auth/verify-code" \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@scarletmail.rutgers.edu","code":"000000"}'
```

Expect `503` prior to OTP lookup mutation.

## Optional Release Evidence Bundle (Recommended)

Store these artifacts for release traceability:

1. `git rev-parse HEAD`
2. `SELECT count(*) FROM audit_events;`
3. `SELECT created_at,event_type FROM audit_events ORDER BY created_at DESC LIMIT 20;`
4. `participantHash` from materialize response

Example:

```bash
git rev-parse HEAD
sqlite3 "${DATABASE_URL:-data/app.db}" "SELECT count(*) FROM audit_events;"
sqlite3 "${DATABASE_URL:-data/app.db}" "SELECT created_at,event_type FROM audit_events ORDER BY created_at DESC LIMIT 20;"
```

## Freeze Criteria

All must pass:

1. Session-admin materialize succeeds without token header.
2. Admin audit events show `authSource:"session"`.
3. Secret strength checks pass.
4. Phase sanity validated pre-smoke.
5. Redis outage contracts verified for send-code and verify-code.

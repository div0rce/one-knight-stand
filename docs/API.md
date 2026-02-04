# API Reference

All routes are App Router handlers under `src/app/api`.

## Auth

### `POST /api/auth/send-code`
Non-enumerable OTP request endpoint.

Request:
```json
{ "email": "user@scarletmail.rutgers.edu" }
```

Response:
- Always `200` with `{ "ok": true }` for non-authenticated outcomes.

Behavior:
- Rutgers email check.
- Redis preflight for outage short-circuit.
- Request rate limit.
- Cooldown suppression.
- OTP issue + email send on allowed path.

### `POST /api/auth/verify-code`
Verifies OTP and sets session cookie.

Request:
```json
{ "email": "user@scarletmail.rutgers.edu", "code": "123456" }
```

Responses:
- `200` `{ "ok": true }`
- `400` `{ "error": "Invalid or expired code" }`
- `429` `{ "error": "Too many requests", "retryAfterSeconds": <n> }`
- `503` `{ "error": "OTP verification is temporarily unavailable" }`

### `GET /api/auth/session`
Session introspection.

Response examples:
```json
{ "authenticated": false }
```
```json
{ "authenticated": true, "email": "user@scarletmail.rutgers.edu" }
```

## Intake

### `POST /api/intake/submit`
Stores intake + survey answers.

Requires:
- valid session
- `SURVEY` phase
- strict survey contract

Error statuses:
- `401` unauthorized
- `400` invalid payload/version mismatch
- `403` intake closed
- `500` schedule misconfigured

### `GET /api/intake/status`
Returns normalized intake state for current session user.

Responses:
```json
{ "completed": false, "confirmed": false }
```
or
```json
{
  "completed": true,
  "confirmed": true,
  "gender": "man",
  "interests": { "men": true, "women": false },
  "surveyVersion": 1,
  "surveyAnswers": { "...": "..." }
}
```

### `POST /api/intake/confirm`
Canonical intent-confirmation endpoint.

Responses:
- `200` `{ "ok": true, "confirmed": true }`
- `400` no intake
- `403` wrong phase
- `500` schedule/internal failure

### `POST /api/match/confirm`
Compatibility alias for `/api/intake/confirm`.

## Match State / Reveal

### `GET /api/match/state`
Returns current server phase.

### `GET /api/match/reveal`
Returns final match visibility for authenticated user.

Responses:
- `401` unauthorized
- `403` phase not revealed
- `409` run incomplete
- `503` run missing
- `200` matched/unmatched payload

## Admin Endpoints

Admin principal required (`session+DB` preferred; legacy token optional bridge).

### `POST /api/admin/match/materialize`
Materializes final matches for `MATCH_RUN_ID`.

Success responses:
- first materialization:
```json
{
  "ok": true,
  "materialized": true,
  "runId": "...",
  "isComplete": true,
  "algorithmVersion": "v1-greedy-deterministic",
  "participantHash": "...",
  "participants": 120,
  "pairs": 60,
  "materializedAt": 1730000000000
}
```
- already materialized:
```json
{
  "ok": true,
  "alreadyMaterialized": true,
  "runId": "...",
  "isComplete": true,
  "...": "..."
}
```

In-progress lock response:
- `409` with `{ error, runId, isComplete:false, startedAt, retryAfterMs }`

### `DELETE /api/admin/match/reset`
Resets stale incomplete lock only.

Requires header:
- `x-reset-confirm: <MATCH_RUN_ID>`

### `GET /api/admin/match/run-report`
Returns run metadata, counts, and last 100 audit events.

Notes:
- Returns `404` intentionally if run row is absent.

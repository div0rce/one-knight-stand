# Milestone 3 Runbook Addendum (Prod-Ready Gate)

This addendum is a hard gate. Do **not** call the system prod-ready until all mandatory checks pass.

## Mandatory Gates

### 1) Admin path via session + DB (no legacy token)

1. Seed an admin user in `admin_users`.
2. Sign in as that admin through OTP/session flow.
3. Call `POST /api/admin/match/materialize` **without** `x-admin-token`.
4. Expect `200`.
5. Verify audit row(s) in `audit_events` show:
   - `event_type` in `ADMIN_MATERIALIZE_*`
   - `metadata.authSource = "session"`

Example DB check:

```sql
SELECT event_type, metadata, created_at
FROM audit_events
WHERE event_type LIKE 'ADMIN_MATERIALIZE_%'
ORDER BY created_at DESC
LIMIT 10;
```

### 2) Secrets hygiene verification

Validate before smoke tests:

- `SESSION_SECRET` is random and at least 32 bytes entropy.
- `OTP_SALT` is random and at least 16 bytes entropy.
- `GMAIL_APP_PASSWORD` is valid, and real delivery is tested (deliverability is the real failure mode).

Recommended shell checks:

```bash
test -n "$SESSION_SECRET"
test -n "$OTP_SALT"
test -n "$GMAIL_APP_PASSWORD"
printf "%s" "$SESSION_SECRET" | wc -c   # must be >= 32
printf "%s" "$OTP_SALT" | wc -c         # must be >= 16
```

### 3) Phase / schedule sanity before functional smoke

Before any feature smoke, verify current phase and schedule behavior:

```bash
curl -s "$BASE/api/match/state"
```

If schedule envs are wrong, stop and fix them first:

- `MATCH_SURVEY_CLOSE_AT`
- `MATCH_INITIAL_REVEAL_AT`
- `MATCH_CONFIRM_CLOSE_AT`
- `MATCH_FINAL_REVEAL_AT`

---

## Optional (Recommended) Release Evidence Bundle

Capture and store:

1. `git rev-parse HEAD`
2. `SELECT count(*) FROM audit_events;`
3. `SELECT created_at, event_type FROM audit_events ORDER BY created_at DESC LIMIT 20;`
4. `participantHash` from materialize response

Example:

```bash
git rev-parse HEAD
sqlite3 "${DATABASE_URL:-data/app.db}" "SELECT count(*) FROM audit_events;"
sqlite3 "${DATABASE_URL:-data/app.db}" "SELECT created_at, event_type FROM audit_events ORDER BY created_at DESC LIMIT 20;"
```

---

## Updated Freeze Criteria

Do **not** declare prod-ready unless all pass:

1. Session-based admin materialize succeeds (no token header).
2. `authSource: "session"` appears in audit metadata for admin actions.
3. Secret-strength checks pass.
4. Phase sanity check passes before smoke execution.

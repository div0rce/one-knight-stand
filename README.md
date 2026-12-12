# One Knight Stand

A Rutgers-only matching app: students sign in with a one-time code sent to their Rutgers email, answer a 36-question survey, confirm, and get one match revealed on a schedule.

**The hard part.** A match run happens once and has to be explainable afterward. Every step is gated by a server-side phase derived from a schedule, matching is deterministic (same participants in, same pairs out), a lock row prevents a run from executing twice, and sensitive actions are written to an audit table.

## Highlights

- **OTP auth that does not leak accounts.** The send endpoint returns `200 { ok: true }` for valid and invalid emails alike; verification is rate limited and fails closed with `503` when Redis is down. Sessions are HMAC-signed cookies.
- **Deterministic matching.** A greedy algorithm processes the participants with the fewest compatible candidates first, ranks partners by survey similarity, and breaks ties lexically. Each run stores a SHA-256 hash of its sorted participant list. Covered by a 38-test unit suite (see the known issue under Status).
- **Run-scoped, idempotent admin operations.** Materialize, reset, and run-report endpoints keyed by an explicit run ID, with reset limited to stale incomplete runs.
- **Small and readable.** 12 API routes, 5 tables (Drizzle on Turso/libSQL), about 3,000 lines of TypeScript in `src/lib` and `src/app/api`.

## Flow

```mermaid
flowchart LR
  S["SURVEY<br/>OTP sign-in, intake"] --> W1["WAITING_INITIAL"]
  W1 --> C["CONFIRMING<br/>idempotent confirm"]
  C --> W2["WAITING_FINAL<br/>admin materializes run"]
  W2 --> R["REVEALED_FINAL<br/>match reveal"]
```

Stack: Next.js 14 (App Router), TypeScript, Turso (libSQL) via Drizzle ORM, Redis for OTP state and rate limits, Nodemailer.

## Status

Built in February 2026 and not developed since. The full flow is implemented in code and is not deployed anywhere. The matching module (`src/lib/matching.ts`) has a unit test suite and CI runs lint, typecheck, and tests; the API routes, auth, and database code have no automated tests. The go-live checklist in [`docs/m3-prod-ready-gate.md`](docs/m3-prod-ready-gate.md) is not recorded as passed, and no match run with real students is recorded in this repository. Treat it as a complete prototype, not a running service.

Known issue: the docs describe partner selection as "highest-ranked by similarity", but the current code sorts candidates best-first and then takes the last one, so it pairs each participant with the least similar compatible candidate. The test suite records this as an expected failure (`it.fails`) instead of hiding it. Eligibility, uniqueness, and determinism are not affected.

## Behavior contracts

- OTP send endpoint is non-enumerable (`200 { ok: true }`) across valid/invalid emails.
- OTP verification fails closed (`503`) when Redis is unavailable.
- Survey payloads are contract-validated server-side (required IDs, no unknown IDs, version-pinned).
- Confirmation is idempotent and phase-gated.
- Final materialization is run-scoped, lock-protected, and auditable.
- Reveal behavior is phase-gated and distinguishes run-missing vs run-incomplete.

## Repo Layout

- `src/app/api/*` - HTTP route handlers
- `src/lib/*` - domain and infrastructure modules
- `drizzle/*` - SQL migrations + snapshots
- `docs/*` - architecture, API, operations, security, runbook

## Quick Start

### 1) Install

```bash
npm install
```

### 2) Configure env

Create `.env.local` (or Vercel env vars) with all required values:

```bash
# DB / Redis
DATABASE_URL=libsql://<your-db>.turso.io
DATABASE_AUTH_TOKEN=<turso-token>
REDIS_URL=redis://localhost:6379

# Auth
SESSION_SECRET=<32+ random bytes>
OTP_SALT=<16+ random bytes>

# Email
GMAIL_USER=<gmail address>
GMAIL_APP_PASSWORD=<gmail app password>

# Schedule (ISO timestamps)
MATCH_SURVEY_CLOSE_AT=<iso datetime>
MATCH_INITIAL_REVEAL_AT=<iso datetime>
MATCH_CONFIRM_CLOSE_AT=<iso datetime>
MATCH_FINAL_REVEAL_AT=<iso datetime>

# Matching
MATCH_RUN_ID=<stable run id>
MATCH_RESET_MIN_AGE_MS=60000

# Optional legacy admin bridge
MATCH_ADMIN_TOKEN=<optional legacy token>

# Optional admin session freshness override
ADMIN_SESSION_MAX_AGE_SECONDS=1800

# Optional proxy trust override (for IP extraction)
TRUST_PROXY=1
```

### 3) Apply migrations (against Turso)

```bash
npm run db:migrate
```

### 4) Start app

```bash
npm run dev
```

## Checks

```bash
npm run lint
npm run typecheck
npm test
```

`npm test` runs 38 Vitest unit tests in `src/lib/matching.test.ts`. They cover the pure matching module only:

- Determinism: same participants give the same pairs in the same order, for any input order (10 seeded 60-person populations, reversed and shuffled).
- Structure: no self-matches, each participant matched at most once, no two leftover participants are compatible.
- Eligibility: pairs need mutual gender interest and the same relationship goal; `toParticipant` drops unconfirmed rows, other survey versions, unknown gender or goal, and incomplete or malformed answers.
- Audit hash: SHA-256 of the sorted emails, independent of input order.

Not tested: API routes, OTP and session auth, rate limiting, the run lock, and anything that touches Turso or Redis.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the same three commands on every push and pull request, on Node 20.

## Documentation Index

- Architecture: `docs/ARCHITECTURE.md`
- API Reference: `docs/API.md`
- Operations Runbook: `docs/OPERATIONS.md`
- Security Model: `docs/SECURITY.md`
- M3 Prod Gate: `docs/m3-prod-ready-gate.md`

## Deployment notes

Designed for a single match run on Vercel with Turso and Redis. Before any real use, work through the checklist in [`docs/m3-prod-ready-gate.md`](docs/m3-prod-ready-gate.md).

---

Built by Moustafa Nasr · [github.com/div0rce](https://github.com/div0rce) · [linkedin.com/in/mn801](https://www.linkedin.com/in/mn801)

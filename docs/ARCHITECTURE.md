# Architecture

## Purpose

One Knight Stand is a deterministic matching pipeline with explicit phase boundaries and auditable state transitions.

The system is optimized for correctness and operational recovery over feature breadth.

## High-Level Components

1. **Client UI (`src/app/page.tsx`)**
- Drives stage transitions from server phase and persisted user state.
- Does not own authority over match lifecycle.

2. **API layer (`src/app/api/*`)**
- Enforces auth, phase gates, and route-specific contracts.
- Adapts domain outcomes to HTTP status + response shape.

3. **Domain modules (`src/lib/*`)**
- `schedule.ts`: phase resolution from env schedule.
- `confirm-intent.ts`: confirmation domain logic.
- `matching.ts`: deterministic participant pairing + hash derivation.
- `admin-auth.ts`: DB-authoritative admin principal resolution.

4. **Persistence**
- Turso/libsql for durable state (`intake`, `match_runs`, `final_matches`, `admin_users`, `audit_events`).
- Redis for ephemeral auth controls (active OTPs, per-issuance attempts, rate limits).

## Phase Model

Phases are strictly derived from schedule env vars:

- `SURVEY`
- `WAITING_INITIAL`
- `CONFIRMING`
- `WAITING_FINAL`
- `REVEALED_FINAL`

No route is allowed to bypass phase policy.

## State Model

### Intake lifecycle
- User submits survey during `SURVEY`.
- Resubmission overwrites intake and clears prior confirmation.
- Confirmation allowed only during `CONFIRMING`.

### Match run lifecycle
- Admin materializes exactly one run (`MATCH_RUN_ID`).
- Lock row (`match_runs`) prevents duplicate run execution.
- `is_complete` marks successful finalization.
- Reset only allowed for stale incomplete locks.

### Reveal lifecycle
- Reveal only during `REVEALED_FINAL`.
- Returns:
  - run missing (`503`)
  - run incomplete (`409`)
  - ineligible (`matched:false, eligible:false`)
  - eligible unmatched (`matched:false, eligible:true`)
  - matched email (`matched:true, eligible:true`)

## Deterministic Matching

Matching is deterministic by design:

- Compatibility: mutual gender-interest predicate.
- Candidate sets: computed once from full participant set.
- Processing order: fewest candidates first, then lexical tie-break.
- Partner selection: highest-ranked by similarity, then stable tie-breaks.
- Audit hash: SHA-256 of sorted participant emails.

## Admin Authority

Preferred path:
- Session cookie auth + `admin_users` role lookup.

Legacy bridge:
- `MATCH_ADMIN_TOKEN` header path remains supported and explicitly logged as legacy source.

## Audit Model

All sensitive actions persist DB audit events via `logAuditEvent`.

Design constraints:
- DB-first audit persistence.
- Best-effort write (no route failure if audit insert fails).
- Audit must not depend on Redis.

## Failure Philosophy

- **send-code**: fail non-enumerably (`200 { ok: true }`) even on Redis outage.
- **verify-code**: fail closed (`503`) on Redis outage.
- **materialize**: strong run-lock semantics with explicit `409` in-progress path.
- **reset**: explicit confirmation header + stale-only policy.

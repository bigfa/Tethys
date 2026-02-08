# Tethys Constitution

## Core Principles

### I. Spec-First Delivery
All meaningful product work MUST start from a spec in `specs/<feature>/`. `spec.md`, `plan.md`, and `tasks.md` must exist before implementation begins.

### II. Cost Is a Product Requirement
Cloudflare usage cost MUST be treated as a first-class constraint. Every feature must define quota behavior, caching strategy, and abuse limits before rollout.

### III. Secure-by-Default Access Control
Authentication and invitation flows MUST be safe by default: single-use tokens, short token expiry, hashed secrets at rest, server-side verification, and strict authorization checks.

### IV. Observable and Auditable Operations
Critical actions (invite generation, invite redemption, login token validation, quota checks, billing state transitions, image job failures) MUST produce structured logs and traceable identifiers.

### V. Incremental, Reversible Releases
Features MUST be deliverable in independent slices (MVP first), guarded by feature flags where needed, and reversible without destructive data operations.

## Product and Platform Constraints

- Primary app framework: Next.js (App Router, TypeScript).
- Target deployment: Cloudflare (Workers/Pages), with D1, R2, Images, and optional Queues.
- Core business policy:
  - Free plan: 10 images/day, no history retention.
  - Paid plan: unlimited usage under fair-use policy, with history retention.
- Abuse protection is mandatory on public write endpoints (rate limit and bot mitigation).
- Payment state is source-of-truth from webhook-confirmed subscription events.

## Workflow and Quality Gates

- `spec.md` must define user stories, acceptance scenarios, explicit requirements, and measurable success criteria.
- `plan.md` must document architecture, constraints, and concrete project structure.
- `tasks.md` must map tasks to user stories and preserve independent testability by story.
- Implementation pull requests must reference task IDs from `tasks.md`.
- Any exception to this constitution requires explicit justification in the feature's plan complexity section.

## Governance
This constitution supersedes ad-hoc process decisions for Tethys. Amendments require an updated version, rationale, and migration note in the commit message.

**Version**: 1.0.0 | **Ratified**: 2026-02-08 | **Last Amended**: 2026-02-08

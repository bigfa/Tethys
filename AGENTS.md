# Tethys Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-02-08

## Project Overview

Tethys is an invite-only background removal SaaS. Users register via admin-issued invite codes and authenticate with email magic links (no passwords). Free users get 10 background removals/day with no history; paid users get unlimited processing with persistent history. Billing state is webhook-driven from Stripe.

## Governance

This project follows a **spec-first** workflow. All work requires specs in `specs/<feature>/` before implementation begins. The constitution at `.specify/memory/constitution.md` supersedes ad-hoc decisions. PRs must reference task IDs from `tasks.md`.

## Active Technologies

| Category | Technology | Version |
|----------|-----------|---------|
| Language | TypeScript | 5.x |
| Runtime | Node.js | 20+ |
| Framework | Next.js (App Router) | 15.x |
| UI | React | latest |
| Validation | Zod | latest |
| ORM | Drizzle-ORM | latest |
| Auth Crypto | jose | latest |
| Database | Cloudflare D1 | — |
| Object Storage | Cloudflare R2 | — |
| Image Processing | Cloudflare Images | — |
| Payments | Stripe (webhook-driven) | latest |
| Email | Resend or Postmark | TBD |
| Unit Testing | Vitest | latest |
| E2E Testing | Playwright | latest |
| Deployment | Cloudflare Workers/Pages | — |

## Project Structure

```text
Tethys/
├── .specify/                       # Specification framework
│   ├── memory/constitution.md      # Project constitution (authoritative)
│   ├── scripts/bash/               # Automation scripts
│   └── templates/                  # Spec/plan/task templates
├── .codex/prompts/                 # Codex AI prompts (speckit.*)
├── specs/
│   └── 001-invite-only-bg-removal/ # Active feature spec
│       ├── spec.md                 # Feature specification
│       ├── plan.md                 # Implementation plan
│       ├── tasks.md                # Task breakdown (42 tasks, 7 phases)
│       ├── data-model.md           # Database schema (9 entities)
│       ├── research.md             # Decision log
│       ├── quickstart.md           # Dev setup guide
│       └── contracts/
│           └── http-api.yaml       # OpenAPI 3.0.3 contract
├── app/                            # Next.js App Router (to be created)
│   ├── (marketing)/page.tsx        # Landing page
│   ├── (auth)/register/page.tsx    # Registration (email + invite code)
│   ├── (auth)/login/page.tsx       # Login (email magic link)
│   ├── (dashboard)/dashboard/      # Upload UI + quota display
│   ├── (dashboard)/history/        # Paid-user history list
│   ├── (dashboard)/billing/        # Subscription management
│   ├── api/auth/request-link/      # Magic link request endpoint
│   ├── api/auth/verify-link/       # Magic link verification endpoint
│   ├── api/invites/                # Admin invite management
│   ├── api/images/process/         # Background removal endpoint
│   ├── api/history/                # History CRUD endpoint
│   └── api/webhooks/stripe/        # Stripe webhook receiver
├── lib/                            # Shared business logic
│   ├── auth/                       # Session management
│   ├── billing/                    # Stripe sync, entitlements
│   ├── images/                     # CF Images processing adapter
│   ├── quota/                      # Free-tier daily usage logic
│   ├── storage/                    # R2 history store adapter
│   ├── security/                   # Hashing, tokens, rate limiting
│   └── observability/              # Structured logging
├── db/                             # Database layer
│   ├── schema.ts                   # Drizzle schema definitions
│   ├── client.ts                   # D1 client setup
│   └── migrations/                 # D1 migration files
└── tests/
    ├── unit/                       # Vitest unit tests
    ├── integration/                # API integration tests
    └── e2e/                        # Playwright E2E tests
```

## Commands

```bash
# Development
pnpm install                        # Install dependencies
pnpm dev                            # Start Next.js dev server
pnpm build                          # Production build

# Database
pnpm drizzle-kit generate           # Generate migration from schema
pnpm drizzle-kit migrate            # Apply migrations
wrangler d1 execute DB --local --file=<migration>.sql  # Local D1 migration

# Testing
pnpm vitest                         # Run unit tests
pnpm vitest run                     # Run unit tests (CI mode)
pnpm playwright test                # Run E2E tests

# Cloudflare
wrangler dev                        # Local dev with CF bindings
wrangler pages deploy               # Deploy to Cloudflare Pages

# Linting
pnpm eslint .                       # Lint
pnpm prettier --check .             # Format check
```

## Code Style

### TypeScript Conventions

- Strict mode enabled; no `any` types unless absolutely necessary
- Use `zod` for all runtime validation (API inputs, env vars, webhook payloads)
- Prefer `type` over `interface` unless extending is needed
- Use barrel exports sparingly — only for `lib/` module boundaries

### Next.js Conventions

- App Router only (no pages/ directory)
- Route handlers in `app/api/*/route.ts` — export named HTTP methods (`GET`, `POST`, `DELETE`)
- Server Components by default; add `'use client'` only when needed
- Use route groups `(auth)`, `(dashboard)`, `(marketing)` for layout organization
- Middleware for auth checks on protected route groups

### Security Conventions (from Constitution)

- All tokens and invite codes stored as **hashes** (never plaintext)
- Magic link tokens are **single-use** with short expiry
- Server-side verification only — never trust client-side auth state
- Rate limiting on all public write endpoints
- No security-sensitive details in user-facing error messages (FR-022)
- Stripe webhook verification via signature before processing

### Database Conventions

- Use Drizzle-ORM for type-safe schema and queries
- All tables use `uuid` string primary keys
- Include `created_at` / `updated_at` timestamps
- Soft-delete via `deleted_at` where applicable (e.g., AssetHistoryItem)
- Foreign key relationships documented in `data-model.md`

### Testing Conventions

- Unit tests: `tests/unit/*.test.ts` — business logic, pure functions
- Integration tests: `tests/integration/*.test.ts` — API route handlers with mocked bindings
- E2E tests: `tests/e2e/*.spec.ts` — full user journeys via Playwright
- Test file naming mirrors source: `lib/quota/check-quota.ts` -> `tests/unit/quota.check-quota.test.ts`

## Key Business Rules

1. **Free plan**: 10 successful background removals per calendar day (UTC). No history retention.
2. **Paid plan**: Unlimited processing under fair-use policy. History persisted in R2 until user deletes.
3. **Invite-only**: Registration requires a valid, unexpired invite code with remaining uses.
4. **Billing source of truth**: Stripe webhooks drive subscription state. Never trust client-side plan claims.
5. **Entitlement downgrade**: When subscription becomes inactive, user reverts to free-tier limits with configurable grace period.

## Data Model (9 Entities)

`User` -> `Subscription` (1:0..1), `DailyUsage` (1:N), `AssetJob` (1:N), `AssetHistoryItem` (1:N)
`InviteCode` -> `InviteRedemption` (1:N)
`AssetJob` -> `AssetHistoryItem` (1:0..1)
`BillingEventLog` (standalone, idempotency key: `provider_event_id`)

Full schema: `specs/001-invite-only-bg-removal/data-model.md`

## API Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/api/auth/request-link` | None | Request magic-link email |
| POST | `/api/auth/verify-link` | Token | Verify magic link, create session |
| POST | `/api/images/process` | Session | Process image (quota-checked) |
| GET | `/api/history` | Session (paid) | List history items |
| DELETE | `/api/history/{itemId}` | Session (paid) | Delete history item |
| POST | `/api/invites` | Admin session | Create invite code |
| POST | `/api/webhooks/stripe` | Stripe signature | Subscription events |

Full contract: `specs/001-invite-only-bg-removal/contracts/http-api.yaml`

## Current Feature: 001-invite-only-bg-removal

- **Branch**: `001-invite-only-bg-removal`
- **Status**: Spec complete, implementation not started
- **Spec**: `specs/001-invite-only-bg-removal/spec.md`
- **Tasks**: 42 tasks across 7 phases
- **MVP scope**: Phase 1-4 (Setup + Foundation + US1 Auth + US2 Free Plan)

### Task Phases

| Phase | Description | Tasks | Dependency |
|-------|-------------|-------|------------|
| 1 | Setup (scaffolding) | T001-T005 | None |
| 2 | Foundational (blocking) | T006-T014 | Phase 1 |
| 3 | US1: Invite-Only Auth (P1) | T015-T021 | Phase 2 |
| 4 | US2: Free Plan (P1) | T022-T027 | Phase 2 |
| 5 | US3: Paid Plan (P2) | T028-T033 | Phase 2 + US2 baseline |
| 6 | US4: Billing & Admin (P3) | T034-T038 | Billing primitives |
| 7 | Polish & Cross-Cutting | T039-T042 | All stories |

US1 and US2 can run in parallel after Phase 2.

## Environment Variables

```env
DATABASE_URL=             # or D1 binding name
R2_BUCKET=                # R2 binding name
CF_IMAGES_ACCOUNT_HASH=   # Cloudflare Images account
EMAIL_API_KEY=            # Resend/Postmark API key
AUTH_TOKEN_SECRET=        # JWT signing secret
STRIPE_SECRET_KEY=        # Stripe secret key
STRIPE_WEBHOOK_SECRET=    # Stripe webhook signing secret
APP_BASE_URL=             # Public app URL (for magic links)
```

## Known Open Questions

1. Fair-use thresholds for paid users (burst throttling heuristics TBD)
2. Email provider: Resend vs Postmark vs internal
3. Organization/team accounts: v1 is individual-only (deferred)

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->

# Implementation Plan: Invite-Only Background Removal SaaS

**Branch**: `001-invite-only-bg-removal` | **Date**: 2026-02-08 | **Spec**: `/Users/rich/Projects/Tethys/specs/001-invite-only-bg-removal/spec.md`
**Input**: Feature specification from `/specs/001-invite-only-bg-removal/spec.md`

## Summary

Build a Next.js web app deployed on Cloudflare with invite-only email magic-link auth, free-tier image background removal (10/day, no server-side history), and paid-tier unlimited processing with saved history, plus a UX refresh that includes session-aware homepage CTAs, multi-source upload inputs (file/drop/paste/url), client-local free history, and compare/reveal transition animation.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20, Next.js App Router 15.x  
**Primary Dependencies**: `next`, `react`, `zod`, `drizzle-orm`, `jose`, `stripe`, `resend`, Cloudflare bindings (`@cloudflare/next-on-pages`)  
**Browser APIs**: Clipboard API, Drag and Drop API, localStorage (or IndexedDB fallback), `prefers-reduced-motion` media query  
**Storage**: Cloudflare D1 (relational metadata), Cloudflare R2 (paid history files), Cloudflare Images transforms  
**Testing**: Vitest (unit), Playwright (E2E), API integration tests for auth/quota/billing flows  
**Target Platform**: Cloudflare Workers/Pages runtime for Next.js deployment  
**Project Type**: Web application (single Next.js repo with server routes)  
**Performance Goals**: p95 processing latency < 20s for <=10 MB images; auth roundtrip < 2m including email click  
**Constraints**: Daily quota correctness for free tier; secure token handling; bounded cost under abuse; robust URL-ingestion handling for CORS/reachability failures; reduced-motion accessible animation fallbacks  
**Scale/Scope**: Initial production target 10k-100k image jobs/month

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Spec-First Delivery**: PASS. This feature includes spec, plan, and task decomposition.
- **Cost Is a Product Requirement**: PASS. Free plan capped at 10/day with no history retention; fair-use controls included for paid plan.
- **Secure-by-Default Access Control**: PASS. Invite-only access, hashed tokens/codes, single-use magic links, authz boundaries.
- **Observable and Auditable Operations**: PASS. Logging/audit requirements defined for critical flows.
- **Incremental, Reversible Releases**: PASS. User-story slices are independently testable and deployable.

## Project Structure

### Documentation (this feature)

```text
specs/001-invite-only-bg-removal/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── http-api.yaml
└── tasks.md
```

### Source Code (repository root)

```text
app/
├── layout.tsx                          # Root layout (html, body, fonts)
├── (marketing)/page.tsx                # Session-aware landing page
├── (auth)/
│   ├── layout.tsx                      # Auth layout (centered card)
│   ├── register/page.tsx               # Register (email + invite code)
│   ├── login/page.tsx                  # Login (email only)
│   └── verify/page.tsx                 # Magic-link landing page; posts token to verify API
├── (dashboard)/
│   ├── layout.tsx                      # Dashboard layout (sidebar, nav, auth guard)
│   ├── dashboard/page.tsx              # Upload UI + quota display + local free history + compare/reveal preview
│   ├── dashboard/admin/page.tsx        # Invite management page
│   ├── history/page.tsx                # Paid-user history list
│   └── billing/page.tsx                # Subscription management
├── api/
│   ├── auth/request-link/route.ts      # Magic link request (login + registration)
│   ├── auth/verify-link/route.ts       # Magic link verification
│   ├── invites/route.ts                # Invite create (POST) + revoke (DELETE)
│   ├── images/process/route.ts         # Background removal endpoint
│   ├── history/route.ts                # History list (GET)
│   ├── history/[itemId]/route.ts       # History delete (DELETE)
│   ├── account/route.ts                # Account deletion (DELETE)
│   └── webhooks/stripe/route.ts        # Stripe webhook receiver
└── components/
    ├── error-states/                   # Shared error UI components
    ├── uploader/                       # Upload entry modes (picker/drop/paste/url)
    └── preview/                        # Compare + reveal animation components

middleware.ts                           # Auth middleware for protected route groups

lib/
├── auth/session.ts                     # Session cookie management (JWT)
├── billing/
│   ├── entitlements.ts                 # Plan entitlement checks
│   ├── stripe-sync.ts                  # Webhook → subscription upsert
│   └── grace-period.ts                 # Downgrade grace logic
├── images/process-image.ts             # CF Images adapter
├── input/
│   ├── normalize-image-input.ts        # Convert paste/drop/url sources into File-like payload
│   └── url-ingest.ts                   # URL fetch/validation helpers
├── client/
│   └── local-history.ts                # Browser-local history persistence for free users
├── quota/
│   ├── check-quota.ts                  # Quota evaluation core
│   └── free-daily-usage.ts             # Free-tier daily counter (UTC)
├── storage/history-store.ts            # R2 read/write/delete
├── security/
│   ├── tokens.ts                       # Hashing, token gen/validation
│   ├── rate-limit.ts                   # Route-level rate limiting
│   └── headers.ts                      # CORS, CSP, security headers
└── observability/logger.ts             # Structured logging

db/
├── schema.ts                           # Drizzle schema definitions
├── client.ts                           # D1 client setup
└── migrations/                         # SQL migration files

scripts/
└── seed-admin.ts                       # Initial admin user seed

tests/
├── unit/
├── integration/
└── e2e/
```

**Structure Decision**: Single Next.js web project with route handlers for backend functionality to keep deployment and ownership simple.

## Phase 0 Research Deliverables

- ~~Confirm final email provider~~ → **Resolved**: Resend (see research.md Q2).
- Validate Cloudflare Images transform path and error-handling semantics.
- ~~Define paid-plan fair-use guardrails~~ → **Resolved**: soft thresholds (60/hr, 500/day) trigger queueing/deprioritization, not hard denials for non-abusive traffic (see research.md Q1).
- ~~Define retention period~~ → **Resolved**: 30-day grace after cancellation (see data-model.md, Subscription.grace_until).
- Decide browser-local history retention policy (count/size cap + eviction).
- Decide URL ingestion strategy (direct client fetch with fallback error handling vs proxy endpoint).
- Specify compare/reveal interaction model (auto reveal duration + manual scrub behavior + reduced-motion fallback).

## Phase 1 Design Deliverables

- ✅ Complete relational schema and indexes in `data-model.md`.
- ✅ Define endpoint contracts in `contracts/http-api.yaml`.
- ✅ Write operator and local-dev flow in `quickstart.md`.

## Complexity Tracking

No constitution violations identified at planning time.

**Notable design changes from initial draft**:
- Login and registration merged into single endpoint to prevent email enumeration (research.md #9).
- `InviteCode.active` boolean replaced with `revoked_at` timestamp (data-model.md).
- `DELETE /api/history` changed to `DELETE /api/history/{itemId}` for RESTful compliance.
- History endpoint now supports cursor-based pagination.
- Added `/auth/verify` landing page pattern to bridge email-click GET flow to POST token verification API.
- Added auth middleware, layout components, admin seed script, CI/CD workflow to task list.
- Added downgrade grace period logic and account deletion requirement.
- Added session-aware homepage behavior for authenticated vs unauthenticated users.
- Added multi-source upload interaction requirements (picker/drop/clipboard/url).
- Added free-tier browser-local history (client-side only) as a distinct UX layer from paid server history.
- Added masked leftward reveal animation + manual compare scrub for processing results.

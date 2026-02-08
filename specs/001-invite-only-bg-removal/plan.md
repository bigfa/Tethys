# Implementation Plan: Invite-Only Background Removal SaaS

**Branch**: `001-invite-only-bg-removal` | **Date**: 2026-02-08 | **Spec**: `/Users/rich/Projects/Tethys/specs/001-invite-only-bg-removal/spec.md`
**Input**: Feature specification from `/specs/001-invite-only-bg-removal/spec.md`

## Summary

Build a Next.js web app deployed on Cloudflare with invite-only email magic-link auth, free-tier image background removal (10/day, no server-side history), and paid-tier unlimited processing with saved history, plus a homepage-first UX that includes session-aware CTAs, multi-source upload inputs (stage-click picker/drop/paste/url), one unified top display stage (preview + processing + result, max 400x400), client-local free history, queue-driven processing/email execution, horizontal dashboard navigation, and a dedicated table-based admin user-management panel with manual plan assignment + optional pro expiry.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20, Next.js App Router 15.x  
**Primary Dependencies**: `next`, `react`, `zod`, `drizzle-orm`, `jose`, `stripe` (optional mode), `resend`, Cloudflare bindings (`@cloudflare/next-on-pages`)  
**Browser APIs**: Clipboard API, Drag and Drop API, localStorage (or IndexedDB fallback), `prefers-reduced-motion` media query, `requestAnimationFrame`  
**Storage**: Cloudflare D1 (relational metadata), Cloudflare R2 (paid history files), Cloudflare Queues (processing/email async tasks), Cloudflare Images transforms  
**Testing**: Vitest (unit), Playwright (E2E), API integration tests for auth/quota/billing flows  
**Target Platform**: Cloudflare Workers/Pages runtime for Next.js deployment  
**Project Type**: Web application (single Next.js repo with server routes)  
**Performance Goals**: p95 processing latency < 20s for <=10 MB images; auth roundtrip < 2m including email click  
**Constraints**: Daily quota correctness for free tier; secure token handling; bounded cost under abuse; robust URL-ingestion handling for CORS/reachability failures; reduced-motion accessible animation fallbacks; homepage uploader must be auth-gated for processing while still supporting pre-submit preview; shared display stage acts as click-to-upload trigger and must stay within 400x400 bounds; processing/email paths must run through queues with retry/DLQ; plan resolution must define deterministic precedence between billing, manual admin assignment (with expiry), and admin forced-pro; system must support Stripe-disabled admin-managed mode  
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
├── (marketing)/page.tsx                # Session-aware landing page + primary upload/removal workbench
├── (auth)/
│   ├── layout.tsx                      # Auth layout (centered card)
│   ├── register/page.tsx               # Register (email + invite code)
│   ├── login/page.tsx                  # Login (email only)
│   └── verify/page.tsx                 # Magic-link landing page; posts token to verify API
├── (dashboard)/
│   ├── layout.tsx                      # Dashboard layout (horizontal top nav + content stack, auth guard)
│   ├── dashboard/page.tsx              # Account overview (quota, shortcuts, recent activity)
│   ├── dashboard/admin/page.tsx        # Admin overview (invite controls + user-management entry)
│   ├── dashboard/admin/users/page.tsx  # Admin user management table page
│   ├── dashboard/history/page.tsx      # Paid-user history list
│   └── dashboard/billing/page.tsx      # Subscription management (hidden when Stripe is disabled)
├── api/
│   ├── auth/request-link/route.ts      # Magic link request (login + registration)
│   ├── auth/verify-link/route.ts       # Magic link verification
│   ├── invites/route.ts                # Invite create (POST) + revoke (DELETE)
│   ├── images/process/route.ts         # Background removal endpoint (enqueue-only)
│   ├── images/proxy/route.ts          # Image proxy for URL preview (fetch + validate + return blob)
│   ├── history/route.ts                # History list (GET)
│   ├── history/[itemId]/route.ts       # History delete (DELETE)
│   ├── admin/users/route.ts            # Admin user list/search/filter
│   ├── admin/users/[userId]/route.ts   # Admin user role/status/plan mutations
│   ├── account/route.ts                # Account deletion (DELETE)
│   └── webhooks/stripe/route.ts        # Stripe webhook receiver (active only in Stripe-enabled mode)
└── components/
    ├── error-states/                   # Shared error UI components
    ├── uploader/                       # Homepage workbench (picker/drop/paste/url + unified top display stage)
    │   └── StageToolbar.tsx            # Floating action toolbar overlay for display stage
    └── preview/                        # Processing + compare animation components (on-image drag split)

middleware.ts                           # Auth middleware for protected route groups

lib/
├── auth/session.ts                     # Session cookie management (JWT)
├── billing/
│   ├── entitlements.ts                 # Plan entitlement checks (billing/manual/admin-forced rules)
│   ├── stripe-sync.ts                  # Webhook → subscription upsert
│   └── grace-period.ts                 # Downgrade grace logic
├── queues/
│   ├── enqueue-process.ts              # Publish image process tasks to queue
│   ├── enqueue-email.ts                # Publish outbound email tasks to queue
│   └── consumers/                      # Queue consumer handlers (process/email + retry/DLQ)
├── images/process-image.ts             # CF Images adapter
├── input/
│   ├── normalize-image-input.ts        # Convert paste/drop/url sources into File-like payload
│   └── url-ingest.ts                   # URL fetch/validation helpers
├── client/
│   └── local-history.ts                # Browser-local history persistence for free users
├── admin/
│   └── user-management.ts              # User list/query/mutation orchestration for admin panel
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

workers/
└── queue-consumers/                    # Cloudflare Queue consumer workers
```

**Structure Decision**: Single Next.js web project with route handlers for backend functionality to keep deployment and ownership simple.

## Phase 0 Research Deliverables

- ~~Confirm final email provider~~ → **Resolved**: Resend (see research.md Q2).
- Validate Cloudflare Images transform path and error-handling semantics.
- ~~Define paid-plan fair-use guardrails~~ → **Resolved**: soft thresholds (60/hr, 500/day) trigger queueing/deprioritization, not hard denials for non-abusive traffic (see research.md Q1).
- ~~Define retention period~~ → **Resolved**: 30-day grace after cancellation (see data-model.md, Subscription.grace_until).
- Decide browser-local history retention policy (count/size cap + eviction).
- Decide URL ingestion strategy (direct client fetch with fallback error handling vs proxy endpoint).
- Specify unified display-stage interaction model (preview -> processing -> result in one container).
- Specify shared display-stage sizing policy (positioned above controls, max 400x400, responsive scaling).
- Specify stage-click upload behavior and interaction precedence versus drag-drop/paste events.
- Specify homepage uploader auth-gating behavior for unauthenticated visitors.
- Specify dashboard/admin layout IA shift from sidebar to horizontal top navigation.
- Specify admin user-table columns/actions and safe mutation rules (self-demotion prevention, self-plan downgrade prevention).
- Specify effective-plan precedence rules for billing webhook state vs manual admin assignment vs admin forced-pro.
- Specify queue topology (processing queue, email queue, retry policy, DLQ and alerting).
- Specify manual pro-expiry semantics and scheduled demotion behavior.
- Specify Stripe-disabled operation mode (feature flags, hidden billing routes, admin-managed plan updates).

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
- Changed interaction model so upload/removal workbench lives on homepage instead of dashboard-only.
- Added pre-submit image preview requirement and immediate in-progress animation requirement.
- Added admin user-management panel scope (user list/search/filter + role/status mutation + audit logging).
- Consolidated preview/processing/result into one shared top display stage with max 400x400 bounds.
- Added click-on-stage image selection as the default file-picker entrypoint.
- Switched dashboard/admin navigation to horizontal top menu with content stacked below.
- Changed admin user management presentation to table-first layout.
- Expanded admin mutations to include manual plan assignment and added admin forced-pro entitlement rule.
- Added queue-first architecture for image processing and outbound email delivery.
- Added optional manual pro-expiry field and deterministic expiry demotion behavior.
- Added Stripe-disabled admin-managed billing mode and conditional UI/API behavior.

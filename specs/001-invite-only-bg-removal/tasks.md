---

description: "Task list for feature 001 implementation"

---

# Tasks: Invite-Only Background Removal SaaS

**Input**: Design documents from `/specs/001-invite-only-bg-removal/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/http-api.yaml`

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Initialize Next.js project scaffolding in `/Users/rich/Projects/Tethys/package.json`, `/Users/rich/Projects/Tethys/next.config.ts`, and `/Users/rich/Projects/Tethys/tsconfig.json`
- [ ] T002 Configure Cloudflare deployment baseline in `/Users/rich/Projects/Tethys/wrangler.toml`
- [ ] T003 Create foundational directories `/Users/rich/Projects/Tethys/app`, `/Users/rich/Projects/Tethys/lib`, `/Users/rich/Projects/Tethys/db`, `/Users/rich/Projects/Tethys/tests`
- [ ] T004 [P] Add linting/formatting configs in `/Users/rich/Projects/Tethys/eslint.config.mjs` and `/Users/rich/Projects/Tethys/prettier.config.mjs`
- [ ] T005 [P] Add base environment template in `/Users/rich/Projects/Tethys/.env.example`
- [ ] T006 [P] Add GitHub Actions CI workflow in `/Users/rich/Projects/Tethys/.github/workflows/ci.yml` (lint, type-check, unit tests, build)

---

## Phase 2: Foundational (Blocking Prerequisites)

- [ ] T007 Create D1 schema/migration files in `/Users/rich/Projects/Tethys/db/migrations/`
- [ ] T008 Implement database client and typed models in `/Users/rich/Projects/Tethys/db/client.ts` and `/Users/rich/Projects/Tethys/db/schema.ts`
- [ ] T009 [P] Implement shared auth/session utilities (httpOnly cookie, JWT signing/verification) in `/Users/rich/Projects/Tethys/lib/auth/session.ts`
- [ ] T010 [P] Implement security helpers (hashing/token generation/validation) in `/Users/rich/Projects/Tethys/lib/security/tokens.ts`
- [ ] T011 [P] Implement structured logging utilities in `/Users/rich/Projects/Tethys/lib/observability/logger.ts`
- [ ] T012 Implement auth middleware for protected route groups in `/Users/rich/Projects/Tethys/middleware.ts`
- [ ] T013 Implement route-level rate limiting middleware/helpers in `/Users/rich/Projects/Tethys/lib/security/rate-limit.ts`
- [ ] T014 [P] Implement CORS and security headers (CSP, X-Frame-Options, etc.) in `/Users/rich/Projects/Tethys/lib/security/headers.ts`
- [ ] T015 Implement quota evaluation core in `/Users/rich/Projects/Tethys/lib/quota/check-quota.ts`
- [ ] T016 Implement Cloudflare image processing adapter in `/Users/rich/Projects/Tethys/lib/images/process-image.ts`
- [ ] T017 Implement R2 history storage adapter in `/Users/rich/Projects/Tethys/lib/storage/history-store.ts`
- [ ] T018 Create admin seed script for initial admin user in `/Users/rich/Projects/Tethys/scripts/seed-admin.ts`

**Checkpoint**: Foundation complete; user stories may proceed.

---

## Phase 3: User Story 1 - Invite-Only Email Registration and Login (Priority: P1) 🎯 MVP

**Goal**: Allow new users to register through invite + magic-link email. Allow existing users to log in with email only (no invite code required).

**Independent Test**: Invite creation -> register with email+invite -> verify link -> authenticated dashboard. Separately: existing user -> login with email only -> verify link -> dashboard.

- [ ] T019 [US1] Build root layout and shared UI shell in `/Users/rich/Projects/Tethys/app/layout.tsx`
- [ ] T020 [US1] Build auth layout in `/Users/rich/Projects/Tethys/app/(auth)/layout.tsx`
- [ ] T021 [US1] Build dashboard layout (horizontal top nav + content stack + auth guard) in `/Users/rich/Projects/Tethys/app/(dashboard)/layout.tsx`
- [ ] T022 [US1] Implement request-link endpoint (login vs registration logic: invite code required only for new users) in `/Users/rich/Projects/Tethys/app/api/auth/request-link/route.ts`
- [ ] T023 [US1] Implement verify-link endpoint in `/Users/rich/Projects/Tethys/app/api/auth/verify-link/route.ts`
- [ ] T024 [US1] Implement invite creation endpoint (admin) in `/Users/rich/Projects/Tethys/app/api/invites/route.ts`
- [ ] T025 [US1] Build register page (email + invite code) in `/Users/rich/Projects/Tethys/app/(auth)/register/page.tsx`
- [ ] T026 [US1] Build login page (email only) in `/Users/rich/Projects/Tethys/app/(auth)/login/page.tsx`
- [ ] T056 [US1] Build magic-link landing page that posts token to verify API in `/Users/rich/Projects/Tethys/app/(auth)/verify/page.tsx`
- [ ] T027 [US1] Add auth integration tests in `/Users/rich/Projects/Tethys/tests/integration/auth.invite-magic-link.test.ts`
- [ ] T028 [US1] Add admin invite authorization tests in `/Users/rich/Projects/Tethys/tests/integration/invites.admin.test.ts`
- [ ] T029 [US1] Add email enumeration prevention test (identical responses for existing vs non-existing emails) in `/Users/rich/Projects/Tethys/tests/integration/auth.enumeration.test.ts`

**Checkpoint**: Invite-only auth flow fully functional. Existing users can log in without invite code.

---

## Phase 4: User Story 2 - Free Plan Background Removal with Daily Quota (Priority: P1) 🎯 MVP

**Goal**: Free users can process up to 10 images/day and download immediate results without persisted history.

**Independent Test**: Free user processes 11 images in one day; first 10 succeed and 11th blocked.

- [ ] T030 [US2] Implement processing endpoint with quota enforcement in `/Users/rich/Projects/Tethys/app/api/images/process/route.ts`
- [ ] T031 [US2] Implement free quota counters (UTC-based daily rollover) in `/Users/rich/Projects/Tethys/lib/quota/free-daily-usage.ts`
- [ ] T032 [US2] Ensure free flow skips persistent history writes in `/Users/rich/Projects/Tethys/lib/images/process-image.ts`
- [ ] T033 [US2] Build homepage upload/removal workbench shell and quota display in `/Users/rich/Projects/Tethys/app/(marketing)/page.tsx`
- [ ] T034 [US2] Build dashboard overview page (non-primary upload surface) in `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/page.tsx`
- [ ] T035 [US2] Add image processing integration tests in `/Users/rich/Projects/Tethys/tests/integration/images.free-quota.test.ts`
- [ ] T036 [US2] Add quota boundary tests (10/11 behavior, UTC day rollover) in `/Users/rich/Projects/Tethys/tests/unit/quota.free-daily-usage.test.ts`

**Checkpoint**: Free-tier processing and quota behavior validated.

---

## Phase 4A: User Story 2A - Homepage-First Workbench and Unified Display Stage (Priority: P1)

**Goal**: Fix homepage CTA behavior for logged-in users and deliver homepage-first upload interactions (stage-click picker/drop/paste/url), one top display stage for preview+processing+result, free-tier local browser history, and compare/reveal transition animation with constrained display bounds.

**Independent Test**: Logged-in user opening `/` sees dashboard-first CTA and full homepage workbench; upload works via stage click, drop, clipboard paste, and URL; one top display stage shows preview before submit, processing animation after submit, then final compare result; display stage never exceeds 400x400; free-user local history survives refresh.

- [ ] T059 [US2A] Implement session-aware homepage CTA logic in `/Users/rich/Projects/Tethys/app/(marketing)/page.tsx`
- [ ] T060 [US2A] Update shared header auth-action behavior in `/Users/rich/Projects/Tethys/app/layout.tsx` (authenticated users see dashboard/account actions instead of register-first prompts)
- [ ] T061 [US2A] Refactor homepage uploader entry interactions (stage-click file picker + drag-drop + clipboard image paste + URL input) in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T062 [US2A] Add image input normalization helpers for paste/drop/url in `/Users/rich/Projects/Tethys/lib/input/normalize-image-input.ts` and `/Users/rich/Projects/Tethys/lib/input/url-ingest.ts`
- [ ] T063 [US2A] Implement free-user browser-local history persistence in `/Users/rich/Projects/Tethys/lib/client/local-history.ts`
- [ ] T064 [US2A] Render free-user local history rail/card list in `/Users/rich/Projects/Tethys/app/(marketing)/page.tsx`
- [ ] T065 [US2A] Implement masked leftward reveal + manual compare scrub component in `/Users/rich/Projects/Tethys/app/components/preview/CompareReveal.tsx`
- [ ] T066 [US2A] Add reduced-motion fallback behavior for reveal animation in `/Users/rich/Projects/Tethys/app/components/preview/CompareReveal.tsx`
- [ ] T067 [US2A] Add integration tests for session-aware homepage CTA and multi-input upload flows in `/Users/rich/Projects/Tethys/tests/integration/ui.session-aware-upload.test.ts`
- [ ] T068 [US2A] Add unit tests for local free-history persistence and eviction policy in `/Users/rich/Projects/Tethys/tests/unit/local-history.test.ts`
- [ ] T069 [US2A] Implement pre-submit image preview state (all input modes) in unified top display stage in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T070 [US2A] Implement immediate processing-state animation lifecycle (submit -> success/failure transition) in the same display stage in `/Users/rich/Projects/Tethys/app/components/preview/CompareReveal.tsx` and `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T071 [US2A] Add unauthenticated homepage submit-gating while preserving local preview in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T072 [US2A] Add integration tests for pre-submit preview and in-progress animation timing in `/Users/rich/Projects/Tethys/tests/integration/ui.home-upload-animation.test.ts`
- [ ] T077 [US2A] Remove separate preview/result cards and consolidate into one shared top display container in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T078 [US2A] Enforce shared display max-width/max-height 400px with responsive scaling styles in `/Users/rich/Projects/Tethys/app/globals.css`
- [ ] T079 [US2A] Add integration/visual tests for shared top display behavior and 400x400 bounds in `/Users/rich/Projects/Tethys/tests/integration/ui.home-display-bounds.test.ts`
- [ ] T083 [US2A] Integrate upload selector into the shared display stage so clicking/tapping preview opens file picker in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T084 [US2A] Add integration test for stage-click upload trigger and keyboard accessibility in `/Users/rich/Projects/Tethys/tests/integration/ui.stage-click-upload.test.ts`

### Phase 4A+ — UI Interaction Polish (Compare, Toolbar, URL Proxy)

**Goal**: Fix compare interaction to produce visible before/after contrast, move all action buttons into a stage-overlaying floating toolbar, and make URL paste auto-download via server proxy with loading state. Merge the two workbench cards into one.

**Independent Test**: After processing, dragging the on-image split line shows original (with background) on left and result (no background) on right with obvious visual contrast. All action buttons (select/process/download) are inside the stage overlay. Pasting a URL shows a loading spinner on stage, then auto-displays the downloaded preview.

- [ ] T110 [US2A+] Rewrite CompareReveal compare interaction: (a) invert layer order — base = output, overlay with clip-path = original, clip from right so left = original, right = result; (b) remove `<input type="range">` slider and replace with pointer-event driven on-image drag (`onPointerDown`/`onPointerMove`/`onPointerUp` + `setPointerCapture`, `clientX` relative to container, clamp 0–100%); (c) add circular drag handle (grip icon, min 44x44 px hit area) on the split divider line; (d) change reveal animation target from 0→100% to 100→50% (sweep right-to-center, hold at 50%), cancel animation on user drag — all in `/Users/rich/Projects/Tethys/app/components/preview/CompareReveal.tsx` and `/Users/rich/Projects/Tethys/app/globals.css`
- [ ] T114 [US2A+] Build floating toolbar component: `position: absolute` bottom of stage, `backdrop-filter: blur(8px)` + semi-transparent background, context-sensitive button set based on stage state (empty/preview/processing/result) in `/Users/rich/Projects/Tethys/app/components/uploader/StageToolbar.tsx` and `/Users/rich/Projects/Tethys/app/globals.css`
- [ ] T115 [US2A+] Move action buttons (select image, process, download) from Upload card into StageToolbar; remove redundant buttons from HomeUploadWorkbench in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T116 [US2A+] Implement image proxy endpoint `POST /api/images/proxy` (JSON body `{ "url": "..." }`) that fetches remote image, validates content type + size, applies SSRF protections (reuse url-ingest logic), returns image blob with `Cache-Control: private, no-store`, no session auth required but IP-based rate limiting enforced in `/Users/rich/Projects/Tethys/app/api/images/proxy/route.ts`
- [ ] T117 [US2A+] Refactor URL paste flow: on paste/input, call proxy endpoint, show loading spinner overlay on stage during fetch, convert response blob to `URL.createObjectURL`, set as local preview in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T118 [US2A+] Add stage loading state UI (spinner or skeleton overlay) for URL proxy download in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx` and `/Users/rich/Projects/Tethys/app/globals.css`
- [ ] T119 [US2A+] Merge "Preview & Result" and "Upload" cards into one self-contained workbench card; move URL input inline below stage or into collapsible toolbar entry in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [ ] T121 [US2A+] Add unit tests for image proxy endpoint (valid image, SSRF rejection, oversized, wrong content type, Cache-Control header) in `/Users/rich/Projects/Tethys/tests/unit/images.proxy.test.ts`
- [ ] T122 [US2A+] Add integration tests for on-image drag compare, floating toolbar state transitions, and URL auto-download flow in `/Users/rich/Projects/Tethys/tests/integration/ui.compare-toolbar-urlproxy.test.ts`
- [x] T123 [US2A+] Fix local history write gate: remove `quota.remaining >= 0` condition so all authenticated users (including pro with `remaining = -1`) write to local history after successful processing. Also update localStorage key from `tethys_local_free_history_v1` to `tethys_local_history_v1` with backward-compatible migration in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx` and `/Users/rich/Projects/Tethys/lib/client/local-history.ts`
- [x] T124 [US2A+] Add single-attempt error handling for URL proxy download failure: on fetch error/timeout/non-image/oversized, show one dismissible toast with error reason, revert stage to previous state (empty or prior image), do NOT automatically retry in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx`
- [x] T125 [US2A+] Add unit/integration tests for local history all-user write (free + pro) and URL proxy failure single-toast behavior in `/Users/rich/Projects/Tethys/tests/integration/ui.local-history-and-url-error.test.ts`

**Checkpoint (Phase 4A + 4A+)**: Homepage/login-state behavior and upload UX (including compare interaction, floating toolbar, URL proxy preview, and local history for all users) reach production quality baseline.

---

## Phase 5: User Story 3 - Paid Plan Unlimited Processing and History (Priority: P2)

**Goal**: Paid users process without daily cap and retain history items.

**Independent Test**: Paid user uploads many images and can list/download/delete history entries.

- [ ] T037 [US3] Implement history list endpoint (cursor-paginated) in `/Users/rich/Projects/Tethys/app/api/history/route.ts`
- [ ] T038 [US3] Implement history delete endpoint in `/Users/rich/Projects/Tethys/app/api/history/[itemId]/route.ts`
- [ ] T039 [US3] Persist paid-user outputs to R2 in `/Users/rich/Projects/Tethys/lib/storage/history-store.ts`
- [ ] T040 [US3] Implement paid entitlement checks in `/Users/rich/Projects/Tethys/lib/billing/entitlements.ts`
- [ ] T041 [US3] Build history UI (list, download, delete) in `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/history/page.tsx`
- [x] T126 [US3] Render image thumbnails (original + output) in dashboard history page using `originalUrl` and `outputUrl` from API response; omit output thumbnail when `downloadAllowed = false` (grace mode); apply lazy loading and responsive sizing in `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/history/page.tsx`
- [ ] T042 [US3] Add paid history authorization tests in `/Users/rich/Projects/Tethys/tests/integration/history.access-control.test.ts`
- [ ] T043 [US3] Add paid unlimited behavior tests in `/Users/rich/Projects/Tethys/tests/integration/images.paid-unlimited.test.ts`

**Checkpoint**: Paid-tier core value complete.

---

## Phase 5A: User Story 5 - Queue-Driven Processing and Email Dispatch (Priority: P2)

**Goal**: Execute image processing and outbound transactional email through queues with retry/DLQ handling while keeping request APIs responsive.

**Independent Test**: Process-image and request-link APIs return accepted responses quickly; queue consumers complete jobs; transient failures retry then move to DLQ with structured logs.

- [ ] T090 [US5] Add queue producer utilities for processing/email tasks in `/Users/rich/Projects/Tethys/lib/queues/enqueue-process.ts` and `/Users/rich/Projects/Tethys/lib/queues/enqueue-email.ts`
- [ ] T091 [US5] Refactor `/api/images/process` and `/api/auth/request-link` to enqueue tasks instead of inline provider execution in `/Users/rich/Projects/Tethys/app/api/images/process/route.ts` and `/Users/rich/Projects/Tethys/app/api/auth/request-link/route.ts`
- [ ] T092 [US5] Add Cloudflare Queue consumers for image processing and email delivery in `/Users/rich/Projects/Tethys/workers/queue-consumers/`
- [ ] T093 [US5] Add queue retry/DLQ observability and failure-handling integration tests in `/Users/rich/Projects/Tethys/tests/integration/queues.reliability.test.ts`

**Checkpoint**: Queue-backed async execution stable for processing and email.

---

## Phase 6: User Story 4 - Billing and Admin Controls (Priority: P3)

**Goal**: Keep entitlements synced from Stripe webhook events (when enabled) and finalize admin operations, including table-based user management, manual plan assignment with optional expiry, and Stripe-disabled admin-managed mode.

**Independent Test**: Webhook events drive plan state transitions that immediately change entitlement checks; admin can list/search/filter users in table format and update role/status/plan/pro-expiry from user management panel with proper authorization, audit records, and admin forced-pro behavior. In Stripe-disabled mode, billing/order entry points are hidden while admin plan controls remain active.

- [ ] T044 [US4] Implement Stripe webhook endpoint in `/Users/rich/Projects/Tethys/app/api/webhooks/stripe/route.ts`
- [ ] T045 [US4] Implement subscription upsert logic in `/Users/rich/Projects/Tethys/lib/billing/stripe-sync.ts`
- [ ] T046 [US4] Implement downgrade grace period logic (30-day history retention, read-only access) in `/Users/rich/Projects/Tethys/lib/billing/grace-period.ts`
- [ ] T047 [US4] Build billing page in `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/billing/page.tsx`
- [ ] T048 [US4] Add invite revoke endpoint (DELETE) in `/Users/rich/Projects/Tethys/app/api/invites/route.ts`
- [ ] T049 [US4] Add webhook idempotency tests in `/Users/rich/Projects/Tethys/tests/integration/billing.webhook-idempotency.test.ts`
- [ ] T050 [US4] Add downgrade/grace period tests in `/Users/rich/Projects/Tethys/tests/integration/billing.downgrade-grace.test.ts`
- [ ] T057 [US4] Add grace-mode history access tests (view allowed, download denied) in `/Users/rich/Projects/Tethys/tests/integration/history.grace-readonly.test.ts`
- [ ] T058 [US4] Add account deletion SLA tests (request accepted, completion <= 30 days) in `/Users/rich/Projects/Tethys/tests/integration/account.deletion-sla.test.ts`
- [ ] T073 [US4] Build admin user management table page (list/search/filter + row actions) in `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/admin/users/page.tsx`
- [ ] T074 [US4] Implement admin user list/search/filter endpoint in `/Users/rich/Projects/Tethys/app/api/admin/users/route.ts`
- [ ] T075 [US4] Implement admin user role/status/plan mutation endpoint in `/Users/rich/Projects/Tethys/app/api/admin/users/[userId]/route.ts`
- [ ] T076 [US4] Add admin user management authorization and audit-log tests in `/Users/rich/Projects/Tethys/tests/integration/admin.users-management.test.ts`
- [ ] T080 [US4] Implement manual plan assignment persistence and effective-plan resolution rules in `/Users/rich/Projects/Tethys/lib/store/store.ts` and `/Users/rich/Projects/Tethys/lib/billing/entitlements.ts`
- [ ] T081 [US4] Enforce admin forced-pro entitlement and self-downgrade guard in admin APIs/UI in `/Users/rich/Projects/Tethys/app/api/admin/users/[userId]/route.ts` and `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/admin/users/page.tsx`
- [ ] T082 [US4] Add integration tests for manual plan updates, webhook precedence, and admin forced-pro behavior in `/Users/rich/Projects/Tethys/tests/integration/admin.users-management.test.ts` and `/Users/rich/Projects/Tethys/tests/integration/billing.downgrade-grace.test.ts`
- [ ] T085 [US4] Add optional `manualPlanExpiresAt` to admin plan mutation API and persistence model in `/Users/rich/Projects/Tethys/app/api/admin/users/[userId]/route.ts`, `/Users/rich/Projects/Tethys/lib/store/store.ts`, and `/Users/rich/Projects/Tethys/lib/store/types.ts`
- [ ] T086 [US4] Implement entitlement precedence with manual-plan expiry evaluation in `/Users/rich/Projects/Tethys/lib/billing/entitlements.ts`
- [ ] T087 [US4] Hide billing/order/checkout navigation and related UI when Stripe config is missing in `/Users/rich/Projects/Tethys/app/(dashboard)/layout.tsx`, `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/page.tsx`, and `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/billing/page.tsx`
- [ ] T088 [US4] Gate Stripe webhook processing and switch to admin-managed billing mode when Stripe config is absent in `/Users/rich/Projects/Tethys/app/api/webhooks/stripe/route.ts` and `/Users/rich/Projects/Tethys/lib/billing/stripe-sync.ts`
- [ ] T089 [US4] Add integration tests for manual pro expiry demotion and Stripe-disabled mode UI/API behavior in `/Users/rich/Projects/Tethys/tests/integration/admin.users-management.test.ts` and `/Users/rich/Projects/Tethys/tests/integration/billing.no-stripe-mode.test.ts`

**Checkpoint**: Billing and admin operations production-ready.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T051 Add user-facing error state components (404, 500, quota exceeded, not entitled) in `/Users/rich/Projects/Tethys/app/components/error-states/`
- [ ] T052 Add observability dashboards and log correlation IDs in `/Users/rich/Projects/Tethys/lib/observability/`
- [ ] T053 Add account deletion endpoint and data erasure job in `/Users/rich/Projects/Tethys/app/api/account/route.ts`
- [ ] T054 Add E2E smoke tests for core journeys in `/Users/rich/Projects/Tethys/tests/e2e/`
- [ ] T055 Document ops runbook and rollout checklist in `/Users/rich/Projects/Tethys/docs/runbook.md`

## Phase 8: Code Review Fixes (Blocking: before production)

**Goal**: Address critical and high-severity issues identified during code review. These fixes ensure correctness, security, and data integrity.

**Prerequisite**: Relevant Phase 2-6 tasks for each affected file must be complete first.

### Critical

- [ ] T094 [FIX] Add atomic invite consumption: replace SELECT+UPDATE in `consumeInvite()` with conditional `UPDATE ... WHERE used_count < max_uses` and check affected rows in `/Users/rich/Projects/Tethys/lib/store/store.ts` — Fixes: race condition allowing over-redemption (FR-058, Invariant 13)
- [ ] T095 [FIX] Add atomic quota increment: replace SELECT+UPDATE in `incrementDailyUsage()` with `INSERT ... ON CONFLICT UPDATE` using conditional check in `/Users/rich/Projects/Tethys/lib/store/store.ts` — Fixes: TOCTOU race allowing >10 free jobs/day (FR-058, Invariant 14)
- [ ] T096 [FIX] Wire BillingEventLog idempotency check into Stripe webhook handler: insert-or-ignore by `provider_event_id` before processing in `/Users/rich/Projects/Tethys/lib/billing/stripe-sync.ts` — Fixes: duplicate webhook events cause double state mutations (FR-059, Invariant 15)
- [ ] T097 [FIX] Add `account_status` column (`active`|`suspended`, default `active`) to users table in schema and migration in `/Users/rich/Projects/Tethys/db/schema.ts` and `/Users/rich/Projects/Tethys/db/migrations/` — Fixes: FR-060 requires persisted suspension state but field is missing from DB

### High

- [ ] T098 [FIX] Add constant-time response to request-link: always enqueue email task (noop for non-existent users) to eliminate timing side-channel in `/Users/rich/Projects/Tethys/app/api/auth/request-link/route.ts` — Fixes: timing attack leaks email registration status (FR-061)
- [ ] T099 [FIX] Enforce fair-use soft thresholds: implement actual deprioritization/delay in queue consumer when paid user exceeds burst/daily limits in `/Users/rich/Projects/Tethys/lib/quota/check-quota.ts` and `/Users/rich/Projects/Tethys/lib/queues/consumers/handle-process-message.ts` — Fixes: `softQueued` flag computed but never acted upon (FR-062)
- [ ] T100 [FIX] Remove stale `plan` field from session JWT; refactor entitlement checks to resolve plan from DB on each request in `/Users/rich/Projects/Tethys/lib/auth/session.ts` and `/Users/rich/Projects/Tethys/lib/billing/entitlements.ts` — Fixes: JWT plan becomes stale during 7-day token lifetime (FR-065)
- [ ] T101 [FIX] Return distinct grace state (`plan: "pro"`, `isGraceMode: true`) instead of `plan: "free"` during grace period in `/Users/rich/Projects/Tethys/lib/billing/entitlements.ts` — Fixes: grace period semantically indistinguishable from free-tier downgrade (FR-066)
- [ ] T102 [FIX] Add SSRF protection to URL ingest: validate resolved IPs against private/loopback/link-local ranges, limit redirect hops to 3 in `/Users/rich/Projects/Tethys/lib/input/url-ingest.ts` — Fixes: fetch with `redirect: "follow"` follows to internal IPs (FR-063)
- [ ] T103 [FIX] Add R2 orphan reconciliation: retry failed R2 deletes via scheduled cleanup job or retry queue in `/Users/rich/Projects/Tethys/lib/storage/history-store.ts` — Fixes: R2 delete failure after DB soft-delete leaves unreachable objects (FR-064)
- [ ] T104 [FIX] Add suspended-user middleware check: verify `account_status = active` in auth middleware and reject suspended users regardless of valid JWT in `/Users/rich/Projects/Tethys/middleware.ts` — Fixes: suspended users can still access system until JWT expires (FR-067)
- [ ] T105 [FIX] Normalize IP extraction in verify-link: use shared `getClientIp()` helper instead of hardcoded `cf-connecting-ip` in `/Users/rich/Projects/Tethys/app/api/auth/verify-link/route.ts` — Fixes: inconsistent IP extraction across auth endpoints

### Medium (from history/thumbnail/toast review)

- [x] T127 [FIX] Add `downloadUrl` field to OpenAPI `HistoryItem` schema (string, format uri, nullable) in `/Users/rich/Projects/Tethys/specs/001-invite-only-bg-removal/contracts/http-api.yaml` — Fixes: contract drift, field returned by API but missing from schema (FR-083)
- [x] T128 [FIX] Remove unused `quota` param from `shouldPersistLocalHistoryEntry` type and call site in `/Users/rich/Projects/Tethys/lib/client/local-history-policy.ts` and `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx` — Fixes: dead input field in policy function (FR-084)
- [x] T129 [FIX] Extract shared auth → item-lookup → R2-read → respond helper for history original/output/download routes; replace duplicate logic in `/Users/rich/Projects/Tethys/app/api/history/[itemId]/original/route.ts`, `/Users/rich/Projects/Tethys/app/api/history/[itemId]/output/route.ts`, and `/Users/rich/Projects/Tethys/app/api/history/[itemId]/download/route.ts` — Fixes: near-identical 40-line route files (FR-090)
- [x] T130 [FIX] Remove redundant `Uint8Array.from()` copy in history route response construction; use existing buffer reference directly in `/Users/rich/Projects/Tethys/app/api/history/[itemId]/original/route.ts`, `/Users/rich/Projects/Tethys/app/api/history/[itemId]/output/route.ts`, and `/Users/rich/Projects/Tethys/app/api/history/[itemId]/download/route.ts` — Fixes: unnecessary memory copy (FR-085)
- [x] T131 [FIX] Replace hardcoded toast hex colours with CSS custom properties (`--toast-error-border`, `--toast-error-bg`, `--toast-error-text`) in `/Users/rich/Projects/Tethys/app/globals.css` — Fixes: theme-breaking hardcoded colours (FR-086)
- [x] T132 [FIX] Change dashboard history thumbnail `object-fit` from `cover` to `contain` in `/Users/rich/Projects/Tethys/app/globals.css` — Fixes: cropping bg-removal output edges (FR-087)
- [x] T133 [FIX] Replace "Output unavailable in grace mode" placeholder with user-oriented text (e.g., "Resubscribe to view output") in `/Users/rich/Projects/Tethys/app/(dashboard)/dashboard/history/page.tsx` — Fixes: internal jargon in user-facing UI (FR-088)
- [x] T134 [FIX] Replace `outputDataUrl: processed.downloadUrl ?? ""` with non-null assertion or explicit guard to prevent empty-string `src` in `/Users/rich/Projects/Tethys/app/components/uploader/HomeUploadWorkbench.tsx` — Fixes: empty string `<img src="">` triggers page-URL request (FR-089)

### Tests for Phase 8

- [ ] T106 [FIX] Add concurrency tests for invite consumption and quota increment race conditions in `/Users/rich/Projects/Tethys/tests/integration/concurrency.invite-quota.test.ts`
- [ ] T107 [FIX] Add Stripe webhook idempotency replay tests in `/Users/rich/Projects/Tethys/tests/integration/billing.webhook-idempotency.test.ts` (extend existing T049)
- [ ] T108 [FIX] Add SSRF protection tests for URL ingest in `/Users/rich/Projects/Tethys/tests/unit/url-ingest.ssrf.test.ts`
- [ ] T109 [FIX] Add suspended-user session rejection tests in `/Users/rich/Projects/Tethys/tests/integration/auth.suspended-user.test.ts`

---

## Dependencies & Execution Order

1. Phase 1 must complete before Phase 2.
2. Phase 2 blocks all user stories.
3. US1, US2, and US2A are all P1 and can proceed once foundational tasks are complete.
4. US2A depends on baseline auth/session state (US1) and processing pipeline (US2).
5. US3 depends on baseline image flow from US2 and entitlement logic from foundation.
6. US5 depends on foundational auth + processing endpoints (US1/US2) and can run in parallel with late US3 work.
7. US4 depends on billing primitives and can overlap late US3/US5 work; admin user-management tasks (T073-T076, T080-T089) additionally depend on US1 role/auth foundations.
8. Phase 7 runs after all required stories are complete.
9. Phase 4A+ depends on Phase 4A completion (T110 rewrites CompareReveal from T065; T115/T119 restructure HomeUploadWorkbench from T061/T077). T116 (proxy endpoint) can start independently once Phase 2 is complete.
10. Phase 8 (Code Review Fixes) MUST complete before production deployment. Individual tasks depend on the Phase 2-6 tasks that created the affected files. T094-T097 (critical) should be prioritized over T098-T105 (high).

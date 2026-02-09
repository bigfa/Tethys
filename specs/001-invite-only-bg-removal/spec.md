# Feature Specification: Invite-Only Background Removal SaaS

**Feature Branch**: `001-invite-only-bg-removal`  
**Created**: 2026-02-08  
**Status**: Draft  
**Input**: User description: "Build an invite-only background removal website with Cloudflare. Free users can remove 10 images/day with no history retention. Paid users have unlimited usage and saved history."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Invite-Only Email Registration and Login (Priority: P1)

A user can access the product only through an admin-generated invite code and email magic-link authentication.

**Why this priority**: Without secure invite-only access, the product cannot be safely launched for internal/controlled rollout.

**Independent Test**: Generate an invite in admin flow, register with email+invite, receive magic link, click link, and land in authenticated dashboard. Separately, test that an existing user can log in with only their email (no invite code).

**Acceptance Scenarios**:

1. **Given** an active invite code with remaining uses, **When** a new user submits email and invite code, **Then** the system sends a single-use magic link and creates/updates a pending redemption record.
2. **Given** an existing registered user, **When** they submit only their email (without invite code), **Then** the system sends a magic link for login.
3. **Given** a valid unexpired magic link token, **When** the user opens the link, **Then** the system creates (or reuses) the user account and issues an authenticated session.
4. **Given** an invalid, expired, or already-used invite/token, **When** the user attempts registration/login, **Then** the system denies access with non-enumerating generic responses.

---

### User Story 2 - Free Plan Background Removal with Daily Quota (Priority: P1)

A logged-in free user can upload images and remove backgrounds, limited to 10 successful outputs per calendar day, with no retained history.

**Why this priority**: This is the core product value and the baseline cost-control model.

**Independent Test**: As a free account, upload 11 valid images on the same day and verify that the first 10 succeed, the 11th is blocked, and no history list is persisted.

**Acceptance Scenarios**:

1. **Given** a free user with remaining quota, **When** they upload a valid image, **Then** the system returns a transparent PNG result.
2. **Given** a free user with 0 remaining quota for the day, **When** they submit another image, **Then** the system blocks processing and shows upgrade guidance.
3. **Given** a processed free-user image, **When** processing completes, **Then** result delivery is available for immediate download but not saved in persistent history.

---

### User Story 2A - Homepage-First Workbench with Unified Preview/Result Stage (Priority: P1)

A user should see the correct homepage actions based on login state, and the homepage itself must contain the primary upload/removal workbench. Upload interactions must support click-on-stage file selection, drag-drop, clipboard paste, and image URL paste with modern visual feedback.

**Why this priority**: Current conversion and usability are blocked by incorrect homepage CTAs, split preview/result panels, and requiring users to leave the homepage before they can process images.

**Independent Test**: Verify logged-in users landing on `/` see dashboard-oriented actions and can process directly from homepage. Verify upload from click-on-stage file selector, drag-drop, clipboard image, and image URL all use one top display stage for pre-submit preview, in-progress animation, and final result compare. Verify free-user local browser history survives page refresh.

**Acceptance Scenarios**:

1. **Given** an authenticated session, **When** user opens `/`, **Then** primary CTA routes to dashboard and homepage displays the full upload/removal workbench.
2. **Given** an unauthenticated visitor, **When** user opens `/`, **Then** page shows registration/login actions and the upload/removal workbench with gated submit behavior that prompts authentication.
3. **Given** user clicks/taps the shared display stage, **When** no image is currently selected, **Then** the hidden file picker opens and accepts supported image files.
4. **Given** user provides an image via stage-click file picker, drag-drop area, clipboard paste, or URL input, **When** input is valid and before submit, **Then** UI renders immediate original-image preview in the same shared display stage placed above input controls.
5. **Given** a valid previewed image, **When** user starts background removal, **Then** the same shared display stage enters processing state immediately and plays automatic leftward-mask animation so progress is visible before final output arrives.
6. **Given** original and background-removed outputs are available, **When** processing succeeds, **Then** the same shared display stage transitions to final compare mode with manual scrubbing and without creating a separate result panel.
7. **Given** any valid image dimension or viewport, **When** the shared display stage renders, **Then** its width and height are each capped at 400 px while preserving aspect ratio and responsive fit on smaller screens.
8. **Given** a free-user processing result, **When** processing succeeds, **Then** result is recorded in browser-local history (client-side only) and is not written to paid-history backend tables.

---

### User Story 3 - Paid Plan Unlimited Processing and History (Priority: P2)

A paid user can process unlimited images (fair-use) and view/download/delete historical files.

**Why this priority**: Paid plan capabilities are required for monetization and long-term user retention.

**Independent Test**: Upgrade a user to paid, process multiple images, verify unlimited processing behavior, and confirm history list/download/delete functionality.

**Acceptance Scenarios**:

1. **Given** a paid user, **When** they process images repeatedly, **Then** daily free-tier caps are not applied.
2. **Given** a paid user has completed jobs, **When** they open history, **Then** they can see metadata and securely access/download assets.
3. **Given** a paid user deletes a history item, **When** deletion succeeds, **Then** associated metadata and object access are revoked.

---

### User Story 4 - Billing and Admin Controls (Priority: P3)

Admin can issue/revoke invite codes, manage users in a table-based admin panel, set user plan manually (including optional pro expiry), and keep subscription state synchronized from payment webhooks when Stripe mode is enabled.

**Why this priority**: Operational control and reliable billing state are necessary for production operations.

**Independent Test**: Create/revoke invite codes as admin, update a target user's role/status/plan/pro-expiry from user-management table, and simulate payment webhook transitions (active, canceled, past_due) to verify entitlement updates and admin forced-pro entitlement. Separately run with Stripe config disabled and confirm billing/checkout entry points are hidden while admin plan controls remain available.

**Acceptance Scenarios**:

1. **Given** an admin user, **When** they create an invite code with expiry and max uses, **Then** the code becomes available immediately for registration.
2. **Given** a verified billing webhook event, **When** subscription status changes, **Then** entitlement (free vs paid) updates within one minute.
3. **Given** an admin user, **When** they open user management panel, **Then** users are shown in a table with searchable/filterable columns for email, role, plan, status, and recent usage.
4. **Given** an admin user edits another user's role, account status, or plan, **When** change is saved, **Then** new permissions/entitlements apply on next auth check and an audit event is recorded.
5. **Given** an admin account, **When** entitlement is resolved, **Then** account is treated as paid (`pro`) by default and self-downgrade to free is blocked in admin tools.
6. **Given** an admin sets a user's plan to `pro` with an expiry timestamp, **When** expiry is reached, **Then** entitlement automatically reverts to non-pro unless an active Stripe subscription or admin-forced override still applies.
7. **Given** runtime Stripe configuration is missing, **When** any user opens dashboard/navigation, **Then** checkout/order/billing UI entry points are hidden and plan control is admin-managed only.

---

### User Story 5 - Queue-Driven Processing and Email Dispatch (Priority: P2)

Image processing and outbound email delivery must be executed through queues so request APIs remain fast and retries/dead-letter handling are centralized.

**Why this priority**: Queue-based execution reduces request timeouts, improves reliability under spikes, and isolates third-party failures (image service/email provider) from user-facing request latency.

**Independent Test**: Submit process and magic-link requests under load and verify API returns quickly with accepted state, queue consumers execute jobs, retries occur on transient errors, and failed messages land in dead-letter queue with observability logs.

**Acceptance Scenarios**:

1. **Given** a valid image processing request, **When** API accepts it, **Then** a processing message is published to queue and job state transitions from `queued` -> terminal status by consumer.
2. **Given** a valid magic-link request, **When** API accepts it, **Then** an email-send message is published to queue and email provider call is executed by consumer, not inline in request path.
3. **Given** transient provider failure, **When** queue consumer retries are exhausted, **Then** message is moved to dead-letter queue and structured error/audit logs are emitted.

### Edge Cases

- Invite code submitted concurrently by two users when only one use remains.
- Email magic link clicked twice or after expiry.
- Free quota boundary at UTC day rollover.
- Image upload unsupported format, oversized file, or corrupted bytes.
- Cloudflare Images transformation failure or upstream rate limit.
- Paid subscription canceled during active session.
- History object exists in metadata but R2 object missing (partial failure recovery).
- Paid user downgrades to free mid-session: history becomes read-only, new processing uses free quota.
- Account deletion requested while async jobs are still processing.
- Clipboard contains non-image payload (text/html only) and should not trigger upload.
- Pasted image URL is unreachable, non-image, blocked by CORS, or exceeds file-size constraints after fetch.
- Local browser history exceeds retention cap and should evict oldest records safely.
- User has `prefers-reduced-motion` enabled; reveal animation must fall back to non-animated compare view.
- User starts processing, then quickly switches input image; UI should cancel old animation state and re-bind to the latest request only.
- Homepage workbench is opened in unauthenticated state; user preview can remain local but processing must not start until auth is valid.
- Very wide/tall images should fit into the shared display stage without exceeding 400 px width or height.
- Manual admin plan assignment and Stripe webhook updates can conflict; effective-plan precedence must be deterministic.
- Admin should be prevented from changing their own effective plan from pro to free in admin tools.
- Processing queue backlog spikes should not block request acceptance beyond timeout budgets.
- Email provider temporary outage should trigger queued retries and DLQ fallback without leaking provider error details to end users.
- Manual pro expiry timestamp lands during an active session; entitlement refresh should converge without requiring unsafe stale access.
- Stripe credentials missing at boot/runtime should force admin-managed billing mode and suppress billing/checkout entry points.
- Two concurrent requests consume the last remaining invite use simultaneously (race condition on `used_count`).
- Two concurrent free-tier requests both pass quota check before either increments the daily counter (TOCTOU race).
- Stripe webhook replayed or delivered multiple times for the same `event_id` (idempotency failure).
- URL ingest follows redirect chain to internal/private/loopback IP address (SSRF vector).
- R2 object delete fails after DB soft-delete succeeds, leaving orphaned storage objects with no metadata reference.
- Session JWT carries stale `plan: "free"` after user upgrades to pro mid-session; entitlement check uses cached JWT value instead of live DB state.
- User is suspended by admin but existing JWT is still valid; suspended user continues to access protected resources until token expires.
- URL proxy download fails mid-loading (timeout, non-image content type, oversized response); stage must revert to empty state with actionable error message.
- Pro user completes processing but local history write is skipped because `quota.remaining` is `-1` (unlimited sentinel) and code gates on `remaining >= 0`.
- URL proxy download fails on first attempt; client must show one-time error toast and must not silently re-attempt the download.
- Dashboard history page renders while user is in grace mode; original thumbnails should still display but output download URLs must be null/omitted.
- History API returns `downloadUrl` field not declared in OpenAPI schema; client codegen or validation misses the field.
- History original/output route handlers copy `Uint8Array` buffer unnecessarily via `Uint8Array.from()` before constructing response, doubling memory for large images.
- Toast error component uses hardcoded hex colours (`#f2b8b5`, `#fff3f3`, `#8f1f1f`) that break under dark mode or custom themes.
- Dashboard history thumbnails use `object-fit: cover`, cropping edges of background-removed outputs where edge detail (hair, fine objects) is most important.
- Grace-period placeholder displays "Output unavailable in grace mode" — "grace mode" is internal jargon not meaningful to end users.
- Local history writes `outputDataUrl: ""` as fallback when `downloadUrl` is absent; empty-string `src` triggers a browser request to the current page URL.
- User drags compare split line outside the stage bounds; pointer capture must clamp calculated position to 0–100% range.
- User begins dragging split line while reveal animation is still sweeping; animation must cancel immediately and yield to manual drag position.
- User pastes a URL that responds with a 3xx redirect to a different content type (e.g., HTML login page); proxy must reject based on final response content type.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support email-based magic-link authentication; password login is out of scope.
- **FR-002**: System MUST require a valid admin-generated invite code for first-time registration.
- **FR-003**: System MUST allow admin to create invite codes with configurable expiry and max uses.
- **FR-004**: System MUST allow admin to deactivate invite codes.
- **FR-005**: System MUST store invite codes and auth tokens as hashes, not plaintext.
- **FR-006**: System MUST enforce single-use, short-lived magic-link tokens.
- **FR-007**: System MUST process uploaded images using the configured background segmentation service and produce downloadable transparent PNG output.
- **FR-008**: System MUST validate upload type and size before processing.
- **FR-009**: Free users MUST be limited to 10 successful background removals per calendar day.
- **FR-010**: System MUST show free users their remaining daily quota before and after each successful process.
- **FR-011**: Free-user outputs MUST NOT be persisted as account history records.
- **FR-012**: Paid users MUST not be subject to the free-tier daily cap; fair-use controls MAY queue or delay requests but MUST NOT enforce a public hard daily cutoff for non-abusive use.
- **FR-013**: Paid-user processed assets MUST be stored and listed in account history.
- **FR-014**: Paid users MUST be able to download and delete their own history items.
- **FR-015**: Users MUST NOT access other users' history objects or metadata.
- **FR-016**: When Stripe mode is enabled, system MUST maintain subscription state from payment webhook events.
- **FR-017**: System MUST downgrade entitlements when subscription is not active, with configurable grace policy.
- **FR-018**: System MUST expose admin-only invite management endpoints/pages.
- **FR-019**: System MUST apply rate limiting to registration, login, and processing endpoints.
- **FR-020**: System MUST capture structured audit logs for auth, invite, quota, billing, and processing events.
- **FR-021**: System MUST provide deterministic processing status states (`queued`, `processing`, `succeeded`, `failed`) for each job.
- **FR-022**: System MUST provide user-facing error messages that do not leak security-sensitive details.
- **FR-023**: Paid-user history MUST be retained by default until user-initiated deletion (or admin policy enforcement).
- **FR-024**: System MUST implement operator-configurable fair-use protections for paid users (for example, burst throttling and abuse detection) without imposing a public daily cap.
- **FR-025**: System MUST NOT require an invite code for returning users to log in; invite code is only required for first-time registration.
- **FR-026**: When a paid user's subscription becomes inactive, system MUST retain their history for a configurable grace period (default 30 days) before marking it for cleanup. During grace, history is read-only (viewable but not downloadable).
- **FR-027**: System MUST allow authenticated users to request deletion of their account and all associated data within 30 days (data erasure).
- **FR-028**: Authentication responses for login and registration MUST be indistinguishable to prevent email enumeration attacks.
- **FR-029**: Homepage MUST render session-aware primary actions: authenticated users get dashboard-first CTA; unauthenticated users get login/register onboarding actions.
- **FR-030**: Upload experience MUST support four input modes: file picker, drag-drop, clipboard image paste, and image URL paste.
- **FR-031**: URL-based upload MUST validate remote content type/size and return actionable errors for invalid or inaccessible URLs.
- **FR-032**: Free-plan users MUST have browser-local processing history (client-side persistence only) that survives refresh and MUST NOT create server-side paid history records.
- **FR-033**: Browser-local free history MUST include at minimum timestamp, thumbnail/preview reference, output reference, and quota snapshot at processing time.
- **FR-034**: [SUPERSEDED by FR-068/FR-071] Result compare MUST use inverted layer order (base = output, overlay = original) and reveal animation MUST target 50% center position.
- **FR-035**: [SUPERSEDED by FR-069/FR-070] Result compare MUST use direct on-image drag split line with pointer events, replacing the separate range slider.
- **FR-036**: UI animation flow MUST respect reduced-motion accessibility settings and provide an immediate static compare fallback.
- **FR-037**: Homepage (`/`) MUST contain the primary upload/removal workbench so users can start image intake directly from landing.
- **FR-038**: Uploader MUST render a pre-submit original-image preview immediately after valid input selection (file/drop/paste/url), before any processing API request is sent.
- **FR-039**: Upon process submission, UI MUST start an automatic "processing" animation immediately (target <= 200 ms from submit) and continue until success/failure terminal state.
- **FR-040**: Processing animation MUST transition to final compare output on success and to explicit error state on failure, without leaving stale in-progress overlays.
- **FR-041**: System MUST provide an admin-only user management panel with paginated list/search/filter by email, role, plan, and account status.
- **FR-042**: Admin MUST be able to update a user's role (`user`/`admin`) and account status (`active`/`suspended`) from the user management panel.
- **FR-043**: Every admin-initiated user-management mutation (role/status/plan) MUST generate a structured audit log entry including actor, target user, previous value, new value, and timestamp.
- **FR-044**: Upload UX MUST use one shared display stage for preview-before-submit, processing animation, and final compare result (no separate preview/result containers).
- **FR-045**: Shared display stage MUST be positioned above upload controls on homepage.
- **FR-046**: Shared display stage MUST cap rendered width and height at 400 px each while preserving aspect ratio and responsive fit on smaller screens.
- **FR-047**: Dashboard/admin information architecture MUST use horizontal top navigation with content stacked below to maximize content area.
- **FR-048**: Admin user-management UI MUST use table layout (rows/columns) rather than card layout.
- **FR-049**: Admin MUST be able to manually set user plan (`free`/`pro`) from the user-management panel.
- **FR-050**: Admin accounts MUST always resolve to pro-tier entitlement for usage and history access; admin self-downgrade to free MUST be blocked in admin tooling.
- **FR-051**: Shared display stage MUST act as the primary file selector trigger; clicking/tapping the stage opens image picker when no active drag/drop event is in progress.
- **FR-052**: Image processing requests MUST publish jobs to a processing queue, and a queue consumer MUST execute background removal plus terminal status updates.
- **FR-053**: Magic-link and other outbound transactional emails MUST publish send tasks to an email queue and be delivered by a queue consumer with retry + DLQ behavior.
- **FR-054**: Admin manual `pro` assignment MUST support optional expiry datetime (`manualPlanExpiresAt`), and entitlement evaluation MUST demote expired manual grants automatically.
- **FR-055**: If Stripe billing configuration is missing, system MUST hide billing/order/checkout UI and links for all users.
- **FR-056**: In Stripe-disabled mode, user plan changes MUST be administered only via admin controls; Stripe webhook processing MUST be bypassed safely.
- **FR-057**: Effective plan precedence MUST be deterministic: admin forced-pro > active Stripe pro > unexpired manual pro grant > free.
- **FR-058**: Invite consumption (`used_count` increment) and free-tier quota increment MUST use atomic operations (D1 transactions or conditional SQL with row-level checks) to prevent race conditions under concurrent requests.
- **FR-059**: Stripe webhook handler MUST check `BillingEventLog` for idempotency before processing any event, using `provider_event_id` as deduplication key. Duplicate events MUST be safely ignored.
- **FR-060**: User entity MUST include a persisted `account_status` field (`active` | `suspended`) in the database schema, distinct from `deactivated_at` (which covers deletion). Admin mutations and middleware MUST reference this field.
- **FR-061**: Auth `request-link` endpoint MUST use constant-time response patterns (e.g., always enqueue an email task and return identical latency) to prevent timing-based email enumeration regardless of whether the email exists in the system.
- **FR-062**: Fair-use soft thresholds (burst per hour, daily cap) for paid users MUST be enforced at the queue consumer or processing layer with actual deprioritization/delay logic; threshold values MUST NOT be computed and discarded.
- **FR-063**: URL ingest MUST validate redirect destinations against an allow-list of public IP ranges to prevent SSRF. Private/loopback/link-local IPs MUST be blocked. Redirect chain depth MUST be bounded (max 3 hops).
- **FR-064**: History deletion MUST handle R2 object cleanup failures with a reconciliation mechanism (retry queue or scheduled cleanup job) to prevent permanently orphaned objects after DB soft-delete succeeds.
- **FR-065**: Session JWT MUST NOT embed mutable entitlement fields (e.g., `plan`) that become stale during token lifetime. Entitlement resolution MUST query current DB/subscription state on each protected request.
- **FR-066**: Grace-period entitlement resolution MUST return a semantically distinct grace state (e.g., `plan: "pro"` with `isGraceMode: true` or a dedicated `grace` status) rather than silently downgrading to `plan: "free"`, so UI can render appropriate read-only messaging.
- **FR-067**: Users with `account_status = suspended` MUST have existing sessions rejected at the auth middleware level; suspension MUST take effect without waiting for JWT expiry.
- **FR-068**: Compare view MUST use inverted layer order — base layer: output (background-removed result, always fully visible), overlay with clip-path: original (with background, clipped from the right). Visually: left of split line = original with background (overlay visible), right of split line = result without background (base visible). This produces obvious before/after contrast when scrubbing.
- **FR-069**: Compare interaction MUST support direct drag-on-image split line via pointer events (`pointerdown`/`pointermove`/`pointerup` with `setPointerCapture`), replacing the separate range slider below the stage.
- **FR-070**: Compare split line MUST render a circular drag handle (grip icon) on the divider line to provide clear affordance for drag interaction. Handle MUST be touch-friendly (minimum 44x44 px hit area).
- **FR-071**: After processing completes, reveal animation MUST sweep the split line from right edge to 50% center position, then hold at 50% for user-controlled drag comparison.
- **FR-072**: If user initiates drag on the split line during reveal animation, the animation MUST cancel immediately and yield to manual control.
- **FR-073**: All primary action buttons (select/change image, process, download) MUST be rendered as a floating toolbar overlaying the bottom of the display stage, not in a separate card below.
- **FR-074**: Floating toolbar MUST display context-sensitive buttons based on stage state: empty → "Select image"; preview → "Change image" + "Remove background"; processing → disabled indicator; result → "Change image" + "Reprocess" + "Download".
- **FR-075**: Floating toolbar MUST use semi-transparent backdrop (`backdrop-filter: blur`) for readability over image content.
- **FR-076**: URL paste (in stage or via URL input) MUST trigger automatic server-side proxy download with a loading state displayed on the display stage, rather than using the raw remote URL directly as preview source.
- **FR-077**: System MUST provide a lightweight image proxy endpoint (`POST /api/images/proxy` with JSON body `{ "url": "..." }`) that fetches, validates content type and size (max 10 MB), and returns the image blob with `Cache-Control: private, no-store`. The endpoint MUST reuse SSRF protections from url-ingest (FR-063). The endpoint does NOT require session authentication (to support unauthenticated homepage preview per FR-029) but MUST enforce IP-based rate limiting to prevent open-proxy abuse.
- **FR-078**: URL proxy download loading state MUST be visually indicated on the display stage (spinner or skeleton overlay) until the image blob is available for local preview via `URL.createObjectURL`.
- **FR-079**: "Preview & Result" and "Upload" cards MUST be merged into one self-contained workbench card; URL input SHOULD be accessible from a collapsible entry within the floating toolbar or inline below the stage.
- **FR-080**: Local history MUST write entries for all authenticated users regardless of plan tier after successful processing. The `quota.remaining` value MUST NOT gate local history writes (pro users return `remaining = -1` which is a valid unlimited-quota sentinel, not a reason to skip history).
- **FR-081**: Dashboard history page for pro users MUST render image thumbnails (original and output) for each history item, using `originalUrl` and `outputUrl` from the API response as `<img>` sources. When `downloadAllowed = false` (grace mode), the output thumbnail MUST be omitted or replaced with a placeholder per FR-026 read-only semantics.
- **FR-082**: URL proxy download failure (timeout, non-image content, unreachable host, oversized response) MUST display a single dismissible toast notification with the error reason and MUST NOT automatically retry. The stage MUST revert to its previous state (empty or prior image).
- **FR-083**: History list API response MUST include three distinct URL fields per item: `originalUrl` (thumbnail of original, always present), `outputUrl` (thumbnail of output, null during grace), and `downloadUrl` (attachment download, null during grace). The `downloadUrl` field MUST be declared in the OpenAPI `HistoryItem` schema.
- **FR-084**: Local history persistence gate (`shouldPersistLocalHistoryEntry`) MUST depend only on the presence of a valid `downloadUrl`. The `quota` object MUST NOT be accepted as a parameter if it is not used in the decision — avoid dead input fields in policy functions.
- **FR-085**: History original/output serving endpoints MUST NOT create redundant copies of byte buffers already held as `Uint8Array`; response construction MUST use the existing buffer reference directly.
- **FR-086**: All UI colour tokens (including toast/error states) MUST use CSS custom properties, not hardcoded hex values, to ensure theme adaptability (dark mode, high-contrast).
- **FR-087**: Dashboard history thumbnails MUST use `object-fit: contain` (not `cover`) to preserve full image content — especially important for background-removed outputs where edge detail matters.
- **FR-088**: User-facing placeholder text MUST NOT expose internal terminology ("grace mode"). Grace-period placeholder for unavailable output thumbnails SHOULD read "Resubscribe to view output" or equivalent user-oriented language.
- **FR-089**: Local history `outputDataUrl` field MUST NOT fall back to empty string `""` when `downloadUrl` is absent; callers MUST assert non-null after the persistence guard or use an explicit sentinel that will not trigger a browser request.
- **FR-090**: History original/output serving routes that share identical auth → item-lookup → R2-read → respond logic SHOULD extract the common flow into a shared helper to eliminate near-duplicate route files.

### Key Entities *(include if feature involves data)*

- **User**: Account identity keyed by email, with role (`user`/`admin`) and entitlement snapshot.
- **InviteCode**: Admin-issued registration code with hash, status, expiry, and usage counters.
- **InviteRedemption**: Audit record linking invite usage to email/user/time/IP.
- **AuthToken**: Single-use magic-link token hash with expiry and consumption status.
- **Subscription**: Billing state record (plan, status, renewal/cancel timestamps, provider IDs).
- **ManualPlanGrant**: Admin-managed plan override record with grant source, optional expiry, and audit metadata.
- **DailyUsage**: Per-user per-day successful processing counter for free-plan enforcement.
- **AssetJob**: Image processing job state and output metadata.
- **ProcessingQueueMessage**: Queue payload for asynchronous image processing execution and retries.
- **EmailQueueMessage**: Queue payload for asynchronous outbound email delivery and retries.
- **AssetHistoryItem**: Paid-only persisted file metadata and object keys for retrieval and deletion.
- **LocalHistoryItem**: Client-only history record for all authenticated users stored in browser persistence (session cache; not synchronized to backend). Serves as immediate post-processing context regardless of plan tier.
- **UserAdminActionLog**: Immutable audit record for admin user-management actions (role/status/plan updates).
- **PlanEntitlementRule**: Effective-plan resolution policy combining billing state, manual admin plan assignment, and admin forced-pro override.
- **AccountDeletionRequest**: User-initiated erasure request with processing state and deadline tracking.
- **ErasureJob**: Background job record that executes irreversible data deletion across metadata and objects.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 95% of first-time registration flows (email + invite) complete within 2 minutes from submit to authenticated session.
- **SC-002**: 100% of free accounts are blocked on the 11th successful request within the same calendar day.
- **SC-003**: 95% of valid image jobs <= 10 MB complete with downloadable output in under 20 seconds.
- **SC-004**: 100% of paid-user history items are access-controlled to the owning account in authorization tests.
- **SC-005**: In Stripe-enabled mode, subscription webhook changes are reflected in entitlement checks within 60 seconds.
- **SC-006**: At least 90% of first-time users can upload and download one processed image without support intervention.
- **SC-007**: 95% of returning-user login flows (email-only magic link) complete within 60 seconds from submit to authenticated session.
- **SC-008**: 95% of valid uploads from each input mode (file, drag-drop, clipboard paste, URL paste) complete successfully in usability testing.
- **SC-009**: 100% of authenticated homepage visits show dashboard-oriented primary CTA in regression tests.
- **SC-010**: Free-user browser-local history persists across page refresh for at least the latest 20 successful jobs.
- **SC-011**: 95% of valid selected images render pre-submit preview in under 500 ms on baseline desktop/mobile devices.
- **SC-012**: 95% of process submissions display in-progress animation within 200 ms and keep visual state active until terminal result.
- **SC-013**: 100% of non-admin access attempts to admin user-management pages/endpoints are denied in authorization tests.
- **SC-014**: 95% of admin user-list queries (with filters) return first page in under 2 seconds for datasets up to 10k users.
- **SC-015**: 100% of tested homepage upload flows use one shared top display stage for preview, processing, and final compare (no duplicate preview/result panels).
- **SC-016**: 100% of visual regression tests confirm shared display stage never exceeds 400 px width or height at supported breakpoints.
- **SC-017**: 100% of admin accounts resolve to `pro` entitlement in automated authorization/entitlement tests.
- **SC-018**: 99% of accepted image process requests enqueue successfully in under 150 ms server-side time (excluding network latency).
- **SC-019**: 99% of accepted magic-link email requests enqueue successfully in under 150 ms server-side time (excluding network latency).
- **SC-020**: 100% of environments without Stripe config hide billing/order/checkout entry points in UI regression tests.
- **SC-021**: 100% of manual pro grants with configured expiry auto-demote entitlement within 60 seconds after expiry in integration tests.
- **SC-022**: 100% of concurrent invite consumption attempts for the last remaining use result in exactly one successful redemption in concurrency tests.
- **SC-023**: 100% of replayed Stripe webhook events (duplicate `provider_event_id`) are idempotently ignored without duplicate state mutations in integration tests.
- **SC-024**: 100% of URL ingest attempts targeting private/loopback/link-local IP addresses are blocked in security tests.
- **SC-025**: 100% of suspended-user requests are rejected at middleware regardless of JWT validity in authorization tests.
- **SC-026**: 100% of compare interactions use direct on-image drag with visible split line and grip handle; no separate range slider exists below the stage in UI regression tests.
- **SC-027**: 95% of URL paste inputs complete proxy download and display local preview within 5 seconds for images under 5 MB on baseline network.
- **SC-028**: 100% of compare reveal animations stop at 50% center position and remain user-draggable in integration tests.
- **SC-029**: 100% of workbench flows have all primary action buttons (select/process/download) within the stage floating toolbar in visual regression tests.
- **SC-030**: 100% of post-processing flows write to local history regardless of user plan tier (free or pro) in integration tests.
- **SC-031**: 100% of dashboard history page renders show image thumbnails for each history item with non-null `outputUrl` in visual regression tests (pro users, non-grace mode).
- **SC-032**: 100% of URL proxy failure scenarios display exactly one error toast and trigger zero automatic retry attempts in integration tests.
- **SC-033**: 100% of history list API responses match the OpenAPI `HistoryItem` schema including `originalUrl`, `outputUrl`, and `downloadUrl` fields in contract tests.
- **SC-034**: 100% of dashboard history thumbnail renders use `object-fit: contain` and display full image content without cropping in visual regression tests.

# Research Notes: Invite-Only Background Removal SaaS

## Decision Log

### 1) App framework and runtime
- **Decision**: Use a single Next.js App Router codebase.
- **Reason**: Simplifies delivery, keeps UI and API logic together, and matches requested framework preference.
- **Alternatives considered**:
  - Separate frontend (Vite + React) + backend (Hono on Workers): More flexible but doubles deployment complexity and CORS overhead.
  - Remix on Cloudflare: Strong Cloudflare support but smaller ecosystem and team familiarity with Next.js is higher.

### 2) Deployment platform
- **Decision**: Deploy on Cloudflare Workers/Pages-compatible Next.js workflow.
- **Reason**: Aligns with prior architecture discussions and keeps latency close to users.
- **Alternatives considered**:
  - Vercel: Best-in-class Next.js hosting but would add vendor dependency and make D1/R2 integration indirect.
  - AWS Lambda@Edge + CloudFront: More operational overhead, farther from the Cloudflare ecosystem already in use.

### 3) Image processing engine
- **Decision**: Use Cloudflare Images background segmentation (`segment=foreground`) for initial release.
- **Reason**: Fast time-to-market and avoids self-managed GPU operations.
- **Alternatives considered**:
  - Self-hosted model (e.g. rembg / U²-Net on a GPU worker): Higher quality control but significant infra cost and ops burden for v1.
  - Third-party API (remove.bg, PhotoRoom): Per-image pricing makes cost unpredictable at scale; adds external dependency.

### 4) Authentication model
- **Decision**: Invite-only registration + email magic-link login (no password).
- **Reason**: Low-friction onboarding and reduced password-security surface area.
- **Alternatives considered**:
  - Email + password: Standard but introduces password storage, reset flows, and credential stuffing risks.
  - OAuth (Google/GitHub): Simpler for users with accounts but excludes users without those providers; also adds redirect flow complexity.

### 5) Quota and monetization
- **Decision**: Free plan is 10 successful images/day with no persistent history; paid plan has unlimited usage with fair-use controls and persisted history.
- **Reason**: Balances user acquisition with cost control and clear upgrade value.
- **Alternatives considered**:
  - Credit-based system (buy N credits): More granular but adds billing complexity and confuses casual users.
  - Free trial (7-day) then paid only: Simpler billing but loses the free tier as an acquisition funnel.

### 6) Storage strategy
- **Decision**: D1 for relational state; R2 for paid-user history files.
- **Reason**: Clean separation between metadata and objects, and cost-efficient object storage.
- **Alternatives considered**:
  - KV for metadata: Faster reads but no relational queries, no JOINs, limited consistency guarantees.
  - External PostgreSQL (Neon/Supabase): Full SQL but adds network hop and external dependency.

### 7) Billing source of truth
- **Decision**: Entitlements derived from webhook-confirmed billing events.
- **Reason**: Prevents client-side tampering and avoids stale entitlement state.
- **Alternatives considered**:
  - Poll Stripe API on each request: Simpler implementation but adds latency and Stripe API rate limit risk.
  - Client-side Stripe.js checkout only: Faster but susceptible to client tampering and race conditions.

### 8) Abuse and risk controls
- **Decision**: Add rate limiting on sensitive endpoints and bot mitigation on public auth/processing endpoints.
- **Reason**: Necessary to protect cost and availability, especially under unlimited paid plan claims.
- **Alternatives considered**:
  - Cloudflare WAF rules only: Easier to set up but less granular (can't enforce per-user rate limits).
  - CAPTCHA on every request: Effective but degrades UX significantly.

### 9) Login vs Registration flow separation
- **Decision**: Single `/api/auth/request-link` endpoint handles both login and registration. Invite code is optional — required only for new users.
- **Reason**: Prevents email enumeration (same response regardless of user existence). Simplifies client flow (one form for both cases). Existing users should not need to remember/possess an invite code to log back in.
- **Alternatives considered**:
  - Separate `/register` and `/login` endpoints: Clearer separation but makes email enumeration trivial (different responses for existing vs new emails).

### 10) Daily quota timezone
- **Decision**: UTC for all daily quota calculations.
- **Reason**: Avoids timezone manipulation attacks (users changing timezone to get extra quota), simplifies server-side logic, and is consistent across all users globally.
- **Alternatives considered**:
  - User-local timezone: More "fair" for individual users but complex to implement, exploitable, and requires storing user timezone.

## Resolved Questions

### Q1: Fair-use thresholds for paid users
- **Decision**: Start with soft thresholds of 60 images/hour and 500 images/day for paid users. Crossing thresholds moves jobs to lower-priority queueing (delay), not hard rejection for non-abusive traffic. Hard blocks are reserved for explicit abuse detections.
- **Reason**: Covers legitimate power users while catching automated abuse, without conflicting with the paid-plan promise of no public hard daily cap.

### Q2: Email provider
- **Decision**: Use **Resend** for transactional email.
- **Reason**: Simple API, good developer experience, competitive pricing, native support for custom domains. Postmark is the fallback if Resend proves unreliable.

### Q3: Organization/team accounts
- **Decision**: **Deferred to v2**. V1 supports individual accounts only.
- **Reason**: Adds significant complexity (roles within teams, shared billing, shared history). Not needed for initial controlled rollout. Can be added later without breaking the individual account model.

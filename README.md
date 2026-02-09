# Tethys

Invite-only AI background removal SaaS built on Cloudflare + Next.js.

## Overview

Tethys provides a fast background removal workflow with role-based access and plan controls:

- Invite-only onboarding (admin-generated invite codes)
- Passwordless email magic-link authentication
- Free plan: up to 10 successful removals per day
- Pro plan: unlimited (fair-use) processing and server-side history
- Admin user management (role/status/plan/manual Pro expiry)
- Queue-ready architecture for image processing and email delivery

## Core Features

### Auth & Access

- Registration requires a valid invite code.
- Existing users can log in by email only.
- Magic links are single-use and time-limited.
- Admin APIs/pages are protected by role checks.

### Image Workflow

- Unified stage on homepage for preview, processing animation, and final compare result.
- Input modes: click-to-upload, drag and drop, clipboard paste, and image URL.
- Stage size capped at `400x400` for predictable UX.
- Processing supports two runtime paths:
  - Queue path (`PROCESSING_QUEUE` + consumer worker)
  - Inline fallback path (when queue binding is unavailable)

### Plans & Billing

- Admin accounts are always treated as Pro.
- Admin can manually set user plan and optional `manualPlanExpiresAt`.
- Deterministic entitlement precedence:
  - admin forced Pro > active Stripe Pro > unexpired manual Pro > free
- Stripe-disabled mode is supported:
  - Billing/checkout UI hidden
  - Plan changes managed by admin only

### History

- All authenticated users: local browser history for recent processing context.
- Free users: no server-side history persistence.
- Pro users: original/output assets persisted to R2 and listed in dashboard history (with original/output thumbnails).

## Architecture

- Frontend/API: Next.js App Router (`app/`)
- DB: Cloudflare D1 (`DB`)
- Object storage: Cloudflare R2 (`HISTORY`)
- Background removal: Cloudflare Images via service worker (`IMAGE_PROCESSOR`)
- Async pipeline: Cloudflare Queues (`PROCESSING_QUEUE`, `EMAIL_QUEUE`) + queue consumer worker
- Email: Resend (`RESEND_API_KEY`, `EMAIL_FROM`)
- Optional billing sync: Stripe webhook (`/api/webhooks/stripe`)

## Project Structure

```text
app/                        # Pages + route handlers
lib/                        # Domain logic (auth, billing, queue, storage)
db/                         # D1 schema + migrations
workers/image-processor/    # Dedicated image processor worker
workers/queue-consumers/    # Queue consumer worker
specs/001-invite-only-bg-removal/
```

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Configure environment:

```bash
cp .env.example .env.local
```

3. Apply D1 migrations:

```bash
npx wrangler d1 execute tethys-db --remote --file=db/migrations/0001_initial.sql
npx wrangler d1 execute tethys-db --remote --file=db/migrations/0002_auth_tokens_invite_id.sql
npx wrangler d1 execute tethys-db --remote --file=db/migrations/0003_subscriptions_manual_plan_expires_at.sql
```

4. Deploy workers:

```bash
npx wrangler deploy --config workers/image-processor/wrangler.toml
npx wrangler deploy --config workers/queue-consumers/wrangler.toml
```

5. Deploy Pages build:

```bash
npx @cloudflare/next-on-pages
npx wrangler pages deploy .vercel/output/static --project-name tethys --branch main
```

## Queue Setup

Create queues once per Cloudflare account/environment:

```bash
npx wrangler queues create tethys-processing
npx wrangler queues create tethys-email
```

Then ensure bindings are present in:

- `wrangler.toml` (`[[queues.producers]]`)
- `workers/queue-consumers/wrangler.toml` (`[[queues.consumers]]`)

## Useful Commands

```bash
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
```

## Documentation

- Chinese README: `README.zh-CN.md`
- English changelog: `CHANGELOG.md`
- Chinese changelog: `CHANGELOG.zh-CN.md`
- Specs: `specs/001-invite-only-bg-removal/`

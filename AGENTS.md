# Tethys Development Guidelines

Last updated: 2026-02-08

## Project Overview

Tethys is an invite-only AI background removal SaaS running on Cloudflare.

Key product rules:

- Invite-only registration (admin-issued codes)
- Email magic-link authentication (no passwords)
- Free plan: 10 successful removals/day + browser-local history only
- Pro plan: unlimited (fair-use) + server-side history in R2
- Admin can manage role/status/plan and manual Pro expiry
- Stripe-enabled and Stripe-disabled (admin-managed) modes are both supported

## Workflow

- Spec-first development is required.
- Feature source of truth lives in `specs/001-invite-only-bg-removal/`.
- API and data model changes must update docs/contracts in the same PR when applicable.

## Active Stack

- TypeScript 5.x
- Next.js 15 (App Router)
- React 19
- Cloudflare Pages + Workers
- Cloudflare D1 / R2 / Queues / Images
- Zod / jose / Stripe SDK
- Vitest + Playwright

## Repository Layout

```text
app/                          # Next.js pages + API route handlers
lib/                          # Domain logic (auth, billing, queue, storage)
db/                           # D1 schema + migrations
workers/image-processor/      # Image processing worker
workers/queue-consumers/      # Queue consumer worker
specs/001-invite-only-bg-removal/
tests/
```

## Runtime Modes

### Billing Mode

- Stripe-enabled: billing webhook synchronizes subscription state.
- Stripe-disabled: billing UI is hidden; plan changes are admin-managed.

### Processing Mode

- Queue-enabled (preferred):
  - API enqueues processing/email tasks
  - Queue consumers finalize jobs and delivery
- Fallback mode:
  - If queue bindings are missing, APIs execute inline safely

## Environment & Bindings

Core bindings:

- `DB` (D1)
- `HISTORY` (R2)
- `IMAGE_PROCESSOR` (service binding)
- `PROCESSING_QUEUE` (queue producer, optional but recommended)
- `EMAIL_QUEUE` (queue producer, optional but recommended)

Key env vars:

- `APP_BASE_URL`
- `AUTH_TOKEN_SECRET`
- `MAGIC_LINK_EXPIRY_MINUTES`
- `RESEND_API_KEY`
- `EMAIL_FROM`
- `STRIPE_SECRET_KEY` (optional)
- `STRIPE_WEBHOOK_SECRET` (optional)

## Commands

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
```

Cloudflare deployment examples:

```bash
npx wrangler deploy --config workers/image-processor/wrangler.toml
npx wrangler deploy --config workers/queue-consumers/wrangler.toml
npx @cloudflare/next-on-pages
npx wrangler pages deploy .vercel/output/static --project-name tethys --branch main
```

## Queue Setup

Create once per account/environment:

```bash
npx wrangler queues create tethys-processing
npx wrangler queues create tethys-email
```

Then ensure producer/consumer bindings are enabled in:

- `wrangler.toml`
- `workers/queue-consumers/wrangler.toml`

## Documentation Policy (Bilingual)

The following files are required and must stay in sync:

- English README: `README.md`
- Chinese README: `README.zh-CN.md`
- English changelog: `CHANGELOG.md`
- Chinese changelog: `CHANGELOG.zh-CN.md`

When behavior, API, or operational flow changes:

1. Update both language versions in the same commit.
2. Add a changelog entry (both languages).
3. If contract/schema changed, also update specs and migration notes.

## Current Delivery Status

- Feature branch `001-invite-only-bg-removal` has implemented:
  - homepage unified 400x400 workbench
  - admin user management + manual Pro expiry
  - queue-ready processing and email flow
  - Stripe-disabled admin-managed mode
- Production domain target: `rm.wpista.com`

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->

# Quickstart: Feature 001

## 1. Prerequisites

- Node.js 20+ (`node -v`)
- pnpm (`corepack enable && corepack prepare pnpm@latest --activate`)
- Wrangler CLI (`pnpm add -g wrangler && wrangler login`)
- Cloudflare account with Workers, D1, R2, Images enabled
- Stripe account with test mode API keys
- Resend account with API key and verified domain

## 2. Initialize App Scaffold

```bash
# Clone and checkout feature branch
git clone <repo-url> && cd Tethys
git checkout 001-invite-only-bg-removal

# Install dependencies
pnpm install

# Copy environment template and fill in values
cp .env.example .env.local
```

## 3. Environment Variables (.env.local)

```env
# Cloudflare bindings (local dev uses wrangler --local)
DATABASE_BINDING=DB
R2_BUCKET_BINDING=HISTORY
CF_IMAGES_ACCOUNT_HASH=<your-cf-account-hash>

# Auth
AUTH_TOKEN_SECRET=<random-32-char-secret>    # generate: openssl rand -hex 32
MAGIC_LINK_EXPIRY_MINUTES=15

# Email (Resend)
RESEND_API_KEY=re_xxxxxxxxxxxx
EMAIL_FROM=noreply@yourdomain.com

# Stripe (test mode)
STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxx

# App
APP_BASE_URL=http://localhost:3000

# Fair-use soft thresholds (optional, defaults shown)
PAID_BURST_SOFT_THRESHOLD_PER_HOUR=60
PAID_DAILY_SOFT_THRESHOLD=500
```

## 4. Cloudflare Local Setup

```bash
# Create D1 database (local)
wrangler d1 create tethys-db --local

# Apply migrations
wrangler d1 execute DB --local --file=db/migrations/0001_initial.sql
wrangler d1 execute DB --local --file=db/migrations/0002_auth_tokens_invite_id.sql
wrangler d1 execute DB --local --file=db/migrations/0003_subscriptions_manual_plan_expires_at.sql

# Create R2 bucket (local)
wrangler r2 bucket create tethys-assets --local

# Deploy the image-processor Worker (required for real background removal on Pages)
wrangler deploy --config workers/image-processor/wrangler.toml

# Optional: create queues for async processing/email
wrangler queues create tethys-processing
wrangler queues create tethys-email
# Then enable producers in root wrangler.toml and deploy queue consumers worker:
wrangler deploy --config workers/queue-consumers/wrangler.toml
```

## 5. Seed Initial Admin User

```bash
# Create the first admin user (required to generate invite codes)
pnpm tsx scripts/seed-admin.ts --email admin@yourdomain.com

# This outputs an admin user ID — no invite code needed for seeded admins
```

## 6. Local Development

```bash
# Start Next.js dev server with Cloudflare bindings
pnpm dev
# → http://localhost:3000

# In a separate terminal, run Stripe webhook forwarding (for billing testing)
stripe listen --forward-to http://localhost:3000/api/webhooks/stripe
```

## 7. Testing Magic Links Locally

In development mode, magic link tokens are **also logged to the console** (stdout) so you don't need a real email inbox:

```
[DEV] Magic link for user@example.com: http://localhost:3000/auth/verify?token=abc123...
```

The `/auth/verify` page should read the token and call `POST /api/auth/verify-link`.

For full email testing, use Resend's test mode or a service like [Mailpit](https://github.com/axllent/mailpit) as a local SMTP trap.

## 8. Running Tests

```bash
# Unit tests
pnpm vitest run

# Unit tests (watch mode)
pnpm vitest

# Integration tests (requires local D1)
pnpm vitest run tests/integration/

# E2E tests (requires running dev server)
pnpm playwright test
```

## 9. Verification Checklist

- [ ] `pnpm dev` starts without errors
- [ ] Admin seed creates admin user in local D1
- [ ] Admin can create invite code via `POST /api/invites`
- [ ] New user registers with email + invite code, magic link appears in console
- [ ] Clicking magic link creates session and redirects to dashboard
- [ ] Existing user logs in with email only (no invite code)
- [ ] Free user quota blocks at 10 successful jobs/day
- [ ] Free jobs do not appear in history
- [ ] Paid user can process without daily cap and view history
- [ ] History pagination works (`cursor` + `limit` params)
- [ ] Stripe webhook (via `stripe listen`) updates entitlement states
- [ ] Invite revocation prevents new registrations with revoked code
- [ ] All unit tests pass: `pnpm vitest run`

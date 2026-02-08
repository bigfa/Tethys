# Data Model: Invite-Only Background Removal SaaS

## Conventions

- **Primary keys**: All tables use `id` (string/uuid).
- **Timestamps**: All `datetime` fields stored as ISO 8601 UTC strings.
- **Canonical timezone**: UTC for all server-side date comparisons (including `DailyUsage.usage_date`).
- **Soft-delete**: Tables with `deleted_at` use soft-delete; queries must filter `WHERE deleted_at IS NULL` by default.

## Entities

## User
- `id` (string/uuid, PK)
- `email` (string, unique, lowercase)
- `email_verified_at` (datetime, nullable)
- `role` (`user` | `admin`)
- `account_status` (`active` | `suspended`, default `active` — admin-controlled account suspension; distinct from `deactivated_at` which covers deletion)
- `deactivated_at` (datetime, nullable — set when account deletion request is accepted)
- `created_at` (datetime)
- `updated_at` (datetime)

**Indexes**:
- UNIQUE on `email`

**Note on `account_status`**: No dedicated index — only two possible values (`active`/`suspended`) with extreme skew toward `active`. Middleware checks suspension via PK lookup (`user_id` from JWT), not by scanning the `account_status` column.

**Lifecycle note**: Account erasure is asynchronous. On deletion request, user is deactivated first; a background erasure job permanently deletes user-linked metadata and objects within 30 days.

## InviteCode
- `id` (string/uuid, PK)
- `code_hash` (string, unique)
- `created_by_user_id` (fk -> User.id)
- `max_uses` (integer)
- `used_count` (integer)
- `expires_at` (datetime, nullable)
- `revoked_at` (datetime, nullable — replaces boolean `active`; null means active, non-null means revoked)
- `created_at` (datetime)

**Indexes**:
- UNIQUE on `code_hash`
- INDEX on `created_by_user_id`

**Note**: An invite code is considered valid when: `revoked_at IS NULL AND used_count < max_uses AND (expires_at IS NULL OR expires_at > NOW())`. The previous `active` boolean was redundant with `expires_at` and `revoked_at`.

**Concurrency**: Consumption MUST use atomic conditional update: `UPDATE invite_codes SET used_count = used_count + 1 WHERE id = ? AND used_count < max_uses AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > datetime('now'))`. The application MUST check affected rows = 1; if 0, the invite is exhausted or invalid.

## InviteRedemption
- `id` (string/uuid, PK)
- `invite_code_id` (fk -> InviteCode.id)
- `email` (string)
- `user_id` (fk -> User.id, nullable until account finalization)
- `ip_hash` (string)
- `redeemed_at` (datetime)

**Indexes**:
- INDEX on `invite_code_id`
- INDEX on `user_id`

## AuthToken
- `id` (string/uuid, PK)
- `email` (string)
- `token_hash` (string, unique)
- `purpose` (`login_magic_link`)
- `expires_at` (datetime)
- `used_at` (datetime, nullable)
- `created_at` (datetime)

**Indexes**:
- UNIQUE on `token_hash`
- INDEX on `email, purpose, used_at` (for finding unused tokens by email)
- INDEX on `expires_at` (for expired token cleanup queries)

## Subscription
- `id` (string/uuid, PK)
- `user_id` (fk -> User.id, unique)
- `provider` (`stripe` | `manual`)
- `provider_customer_id` (string, nullable)
- `provider_subscription_id` (string, unique, nullable)
- `plan` (`free` | `pro`)
- `status` (`active` | `trialing` | `past_due` | `canceled` | `incomplete`)
- `current_period_end` (datetime, nullable)
- `grace_until` (datetime, nullable — set to current_period_end + 30 days on cancellation; history is read-only during grace)
- `manual_plan_expires_at` (datetime, nullable — when set by admin manual plan grant, entitlement reverts after expiry unless superseded)
- `updated_at` (datetime)

**Indexes**:
- UNIQUE on `user_id`
- UNIQUE on `provider_subscription_id` (when non-null)
- INDEX on `provider_customer_id`

## DailyUsage
- `id` (string/uuid, PK)
- `user_id` (fk -> User.id)
- `usage_date` (date, UTC calendar date — e.g. `2026-02-08`)
- `successful_count` (integer)
- `updated_at` (datetime)

**Indexes**:
- UNIQUE on (`user_id`, `usage_date`)

## AssetJob
- `id` (string/uuid, PK)
- `user_id` (fk -> User.id)
- `status` (`queued` | `processing` | `succeeded` | `failed`)
- `input_mime` (string)
- `input_size_bytes` (integer)
- `output_mime` (string, nullable)
- `output_size_bytes` (integer, nullable)
- `error_code` (string, nullable)
- `created_at` (datetime)
- `completed_at` (datetime, nullable)

**Indexes**:
- INDEX on `user_id, created_at DESC` (for listing user's recent jobs)
- INDEX on `status` (for processing queue)

## QueueTask (logical, provider-managed)
- `id` (string/uuid, queue message ID)
- `queue_name` (`image_processing` | `email_dispatch`)
- `task_type` (string)
- `payload_json` (json)
- `attempt` (integer)
- `enqueued_at` (datetime)

**Note**: Queue tasks are persisted in Cloudflare Queues (not D1). Optional mirrored logs may be emitted into observability/audit sinks for diagnostics.

## AssetHistoryItem (paid only)
- `id` (string/uuid, PK)
- `job_id` (fk -> AssetJob.id, unique)
- `user_id` (fk -> User.id)
- `r2_original_key` (string)
- `r2_output_key` (string)
- `created_at` (datetime)
- `deleted_at` (datetime, nullable)

**Indexes**:
- UNIQUE on `job_id`
- INDEX on `user_id, deleted_at, created_at DESC` (for paginated history listing, filtering out soft-deleted items)

## BillingEventLog
- `id` (string/uuid, PK)
- `provider` (`stripe`)
- `provider_event_id` (string, unique)
- `event_type` (string)
- `processed_at` (datetime)
- `status` (`processed` | `ignored` | `failed`)
- `error_message` (string, nullable)

**Indexes**:
- UNIQUE on `provider_event_id` (idempotency key)

## AccountDeletionRequest
- `id` (string/uuid, PK)
- `user_id` (fk -> User.id, unique)
- `requested_at` (datetime)
- `deadline_at` (datetime — requested_at + 30 days)
- `status` (`pending` | `processing` | `completed` | `failed`)
- `completed_at` (datetime, nullable)

**Indexes**:
- UNIQUE on `user_id`
- INDEX on `status, deadline_at`

## ErasureJob
- `id` (string/uuid, PK)
- `deletion_request_id` (fk -> AccountDeletionRequest.id, unique)
- `status` (`queued` | `running` | `succeeded` | `failed`)
- `attempt_count` (integer)
- `last_error` (string, nullable)
- `created_at` (datetime)
- `updated_at` (datetime)

**Indexes**:
- UNIQUE on `deletion_request_id`
- INDEX on `status, created_at`

## Relationships

- User 1 -> 0..1 Subscription
- User 1 -> N DailyUsage
- User 1 -> N AssetJob
- User 1 -> N AssetHistoryItem
- User 1 -> 0..1 AccountDeletionRequest
- InviteCode 1 -> N InviteRedemption
- AssetJob 1 -> 0..1 AssetHistoryItem
- AccountDeletionRequest 1 -> 0..1 ErasureJob

## Invariants

1. A free user must never exceed 10 successful jobs per `usage_date` (UTC).
2. `AuthToken.used_at` can only be set once (single-use enforcement).
3. `InviteCode.used_count` must never exceed `max_uses` (enforced via atomic increment with check).
4. Only paid users (or users within grace period) can have non-deleted `AssetHistoryItem` rows.
5. `BillingEventLog.provider_event_id` must be idempotent (UNIQUE constraint + insert-or-ignore).
6. `AssetHistoryItem` rows for a user whose `Subscription.grace_until < NOW()` are eligible for cleanup.
7. No user can access another user's `AssetHistoryItem` or `AssetJob` records (enforced at query layer via `user_id` filter).
8. A user with `User.deactivated_at IS NOT NULL` cannot create new auth sessions or new processing jobs.
9. Every `AccountDeletionRequest` must complete or fail by `deadline_at`, with completion target <= 30 days from request.
10. `Subscription.manual_plan_expires_at` must only be set when `provider = manual` and `plan = pro`.
11. Effective entitlement precedence is deterministic: admin forced-pro > active Stripe pro > unexpired manual pro grant > free.
12. When Stripe runtime configuration is disabled, plan changes are admin-managed and Stripe webhook events are ignored safely.
13. `InviteCode.used_count` increment MUST be atomic (conditional UPDATE with `WHERE used_count < max_uses`) to prevent race conditions; application MUST NOT use separate SELECT-then-UPDATE.
14. `DailyUsage.successful_count` increment MUST be atomic (INSERT ... ON CONFLICT UPDATE with conditional check) to prevent TOCTOU quota bypass under concurrent requests.
15. `BillingEventLog.provider_event_id` MUST be checked before any Stripe webhook processing; duplicate events MUST be inserted as `ignored` status without mutating subscription state.
16. A user with `account_status = suspended` MUST be denied at auth middleware regardless of valid JWT session; suspended status takes immediate effect.
17. R2 object deletion failures MUST be recoverable via a reconciliation mechanism; DB soft-delete and R2 delete are not transactional and partial failure MUST NOT leave permanently orphaned objects.

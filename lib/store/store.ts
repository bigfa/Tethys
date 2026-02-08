import { getCloudflareEnvBindings } from "@/lib/cloudflare";
import { logger } from "@/lib/observability/logger";
import { generateInviteCode, generateOpaqueToken, hashValue } from "@/lib/security/tokens";
import * as memory from "@/lib/store/memory-store";
import type {
  AccountStatus,
  AccountDeletionRequestRecord,
  AdminUserListItem,
  AssetHistoryRecord,
  AssetJobRecord,
  AssetJobStatus,
  DailyUsageRecord,
  InviteRecord,
  ListUsersForAdminInput,
  Plan,
  Role,
  SubscriptionRecord,
  SubscriptionProvider,
  SubscriptionStatus,
  UserRecord
} from "@/lib/store/types";

function nowIso() {
  return new Date().toISOString();
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function getDb() {
  return getCloudflareEnvBindings().DB ?? null;
}

async function first<T = Record<string, unknown>>(
  query: string,
  values: unknown[]
): Promise<T | null> {
  const db = getDb();
  if (!db) {
    return null;
  }

  return db.prepare(query).bind(...values).first<T>();
}

async function all<T = Record<string, unknown>>(query: string, values: unknown[]): Promise<T[]> {
  const db = getDb();
  if (!db) {
    return [];
  }

  const result = await db.prepare(query).bind(...values).all<T>();
  return result.results ?? [];
}

async function run(query: string, values: unknown[]): Promise<number> {
  const db = getDb();
  if (!db) {
    return 0;
  }

  const result = await db.prepare(query).bind(...values).run();
  return result.meta?.changes ?? 0;
}

type UserRow = {
  id: string;
  email: string;
  role: Role;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
  deactivated_at: string | null;
};

function mapUserRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    accountStatus: row.account_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deactivatedAt: row.deactivated_at
  };
}

type InviteRow = {
  id: string;
  code_hash: string;
  created_by_user_id: string;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

function mapInviteRow(row: InviteRow): InviteRecord {
  return {
    id: row.id,
    codeHash: row.code_hash,
    createdByUserId: row.created_by_user_id,
    maxUses: row.max_uses,
    usedCount: row.used_count,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    createdAt: row.created_at
  };
}

type SubscriptionRow = {
  id: string;
  user_id: string;
  provider: SubscriptionProvider;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  plan: Plan;
  status: SubscriptionStatus;
  current_period_end: string | null;
  grace_until: string | null;
  manual_plan_expires_at: string | null;
  updated_at: string;
};

function mapSubscriptionRow(row: SubscriptionRow): SubscriptionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider,
    providerCustomerId: row.provider_customer_id,
    providerSubscriptionId: row.provider_subscription_id,
    plan: row.plan,
    status: row.status,
    currentPeriodEnd: row.current_period_end,
    graceUntil: row.grace_until,
    manualPlanExpiresAt: row.manual_plan_expires_at,
    updatedAt: row.updated_at
  };
}

type DailyUsageRow = {
  id: string;
  user_id: string;
  usage_date: string;
  successful_count: number;
  updated_at: string;
};

function mapDailyUsageRow(row: DailyUsageRow): DailyUsageRecord {
  return {
    id: row.id,
    userId: row.user_id,
    usageDate: row.usage_date,
    successfulCount: row.successful_count,
    updatedAt: row.updated_at
  };
}

type AssetJobRow = {
  id: string;
  user_id: string;
  status: AssetJobStatus;
  input_mime: string;
  input_size_bytes: number;
  output_mime: string | null;
  output_size_bytes: number | null;
  error_code: string | null;
  created_at: string;
  completed_at: string | null;
};

function mapAssetJobRow(row: AssetJobRow): AssetJobRecord {
  return {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    inputMime: row.input_mime,
    inputSizeBytes: row.input_size_bytes,
    outputMime: row.output_mime,
    outputSizeBytes: row.output_size_bytes,
    errorCode: row.error_code,
    createdAt: row.created_at,
    completedAt: row.completed_at
  };
}

type AssetHistoryRow = {
  id: string;
  job_id: string;
  user_id: string;
  original_key: string;
  output_key: string;
  created_at: string;
  deleted_at: string | null;
};

function mapAssetHistoryRow(row: AssetHistoryRow): AssetHistoryRecord {
  return {
    id: row.id,
    jobId: row.job_id,
    userId: row.user_id,
    originalKey: row.original_key,
    outputKey: row.output_key,
    createdAt: row.created_at,
    deletedAt: row.deleted_at
  };
}

type AccountDeletionRequestRow = {
  id: string;
  user_id: string;
  requested_at: string;
  deadline_at: string;
  status: "pending" | "processing" | "completed" | "failed";
  completed_at: string | null;
};

function mapAccountDeletionRequestRow(row: AccountDeletionRequestRow): AccountDeletionRequestRecord {
  return {
    id: row.id,
    userId: row.user_id,
    requestedAt: row.requested_at,
    deadlineAt: row.deadline_at,
    status: row.status,
    completedAt: row.completed_at
  };
}

type AdminUserListRow = {
  id: string;
  email: string;
  role: Role;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
  deactivated_at: string | null;
  plan: Plan;
  subscription_status: SubscriptionStatus | null;
  subscription_provider: SubscriptionProvider | null;
  manual_plan_expires_at: string | null;
  today_usage: number | null;
};

function mapAdminUserListRow(row: AdminUserListRow): AdminUserListItem {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    accountStatus: row.account_status,
    plan: row.plan,
    subscriptionStatus: row.subscription_status ?? "active",
    subscriptionProvider: row.subscription_provider ?? "stripe",
    manualPlanExpiresAt: row.manual_plan_expires_at,
    todayUsageCount: row.today_usage ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deactivatedAt: row.deactivated_at
  };
}

function decodeAdminCursor(cursor: string | null | undefined): { createdAt: string; id: string } | null {
  if (!cursor) {
    return null;
  }

  const [createdAt, id] = cursor.split("|");
  if (!createdAt || !id) {
    return null;
  }

  return { createdAt, id };
}

export async function getUserByEmail(email: string): Promise<UserRecord | null> {
  const normalized = normalizeEmail(email);
  const db = getDb();
  if (!db) {
    return memory.getUserByEmail(normalized);
  }

  const row = await first<UserRow>(
    `SELECT id, email, role, account_status, created_at, updated_at, deactivated_at
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [normalized]
  );

  if (!row || row.deactivated_at) {
    return null;
  }

  return mapUserRow(row);
}

export async function getUserById(userId: string): Promise<UserRecord | null> {
  const db = getDb();
  if (!db) {
    return memory.getUserById(userId);
  }

  const row = await first<UserRow>(
    `SELECT id, email, role, account_status, created_at, updated_at, deactivated_at
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId]
  );

  if (!row) {
    return null;
  }

  return mapUserRow(row);
}

export async function createUser(email: string, role: Role = "user"): Promise<UserRecord> {
  const normalized = normalizeEmail(email);
  const existing = await getUserByEmail(normalized);
  if (existing) {
    return existing;
  }

  const db = getDb();
  if (!db) {
    return memory.createUser(normalized, role);
  }

  const now = nowIso();
  const id = crypto.randomUUID();

  await run(
    `INSERT INTO users (
      id, email, role, account_status, email_verified_at, deactivated_at, created_at, updated_at
    )
     VALUES (?, ?, ?, 'active', NULL, NULL, ?, ?)`,
    [id, normalized, role, now, now]
  );

  const subscriptionId = crypto.randomUUID();
  await run(
    `INSERT INTO subscriptions (
      id, user_id, provider, provider_customer_id, provider_subscription_id,
      plan, status, current_period_end, grace_until, manual_plan_expires_at, updated_at
    ) VALUES (?, ?, 'stripe', NULL, NULL, 'free', 'active', NULL, NULL, NULL, ?)
    ON CONFLICT(user_id) DO NOTHING`,
    [subscriptionId, id, now]
  );

  return {
    id,
    email: normalized,
    role,
    accountStatus: "active",
    createdAt: now,
    updatedAt: now,
    deactivatedAt: null
  };
}

export async function setUserRole(userId: string, role: Role): Promise<UserRecord | null> {
  const db = getDb();
  if (!db) {
    return memory.setUserRole(userId, role);
  }

  const now = nowIso();
  const changed = await run(`UPDATE users SET role = ?, updated_at = ? WHERE id = ?`, [role, now, userId]);
  if (!changed) {
    return null;
  }

  return getUserById(userId);
}

export async function setUserStatus(userId: string, status: AccountStatus): Promise<UserRecord | null> {
  const db = getDb();
  if (!db) {
    return memory.setUserStatus(userId, status);
  }

  const now = nowIso();
  const changed = await run(
    `UPDATE users
     SET account_status = ?, updated_at = ?
     WHERE id = ?`,
    [status, now, userId]
  );
  if (!changed) {
    return null;
  }

  return getUserById(userId);
}

export async function listUsersForAdmin(
  input: ListUsersForAdminInput
): Promise<{ items: AdminUserListItem[]; nextCursor: string | null }> {
  const db = getDb();
  if (!db) {
    return memory.listUsersForAdmin(input);
  }

  const cappedLimit = Math.min(Math.max(input.limit, 1), 100);
  const usageDate = new Date().toISOString().slice(0, 10);
  const cursor = decodeAdminCursor(input.cursor);
  const filters: string[] = [];
  const values: unknown[] = [usageDate];

  const normalizedSearch = input.search?.trim().toLowerCase();
  if (normalizedSearch) {
    filters.push("LOWER(u.email) LIKE ?");
    values.push(`%${normalizedSearch}%`);
  }

  if (input.role) {
    filters.push("u.role = ?");
    values.push(input.role);
  }

  if (input.plan) {
    filters.push("CASE WHEN u.role = 'admin' THEN 'pro' ELSE COALESCE(s.plan, 'free') END = ?");
    values.push(input.plan);
  }

  if (input.status === "active") {
    filters.push("u.account_status = 'active'");
  } else if (input.status === "suspended") {
    filters.push("u.account_status = 'suspended'");
  }

  if (cursor) {
    filters.push("(u.created_at < ? OR (u.created_at = ? AND u.id < ?))");
    values.push(cursor.createdAt, cursor.createdAt, cursor.id);
  }

  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  values.push(cappedLimit + 1);

  const rows = await all<AdminUserListRow>(
    `SELECT
        u.id,
        u.email,
        u.role,
        u.account_status,
        u.created_at,
        u.updated_at,
        u.deactivated_at,
        CASE WHEN u.role = 'admin' THEN 'pro' ELSE COALESCE(s.plan, 'free') END AS plan,
        COALESCE(s.status, 'active') AS subscription_status,
        COALESCE(s.provider, 'stripe') AS subscription_provider,
        s.manual_plan_expires_at,
        COALESCE(d.successful_count, 0) AS today_usage
     FROM users u
     LEFT JOIN subscriptions s ON s.user_id = u.id
     LEFT JOIN daily_usage d ON d.user_id = u.id AND d.usage_date = ?
     ${whereClause}
     ORDER BY u.created_at DESC, u.id DESC
     LIMIT ?`,
    values
  );

  const hasMore = rows.length > cappedLimit;
  const pageRows = rows.slice(0, cappedLimit);
  const items = pageRows.map(mapAdminUserListRow);
  const last = items[items.length - 1];

  return {
    items,
    nextCursor: hasMore && last ? `${last.createdAt}|${last.id}` : null
  };
}

export async function ensureAdminUser(email: string): Promise<UserRecord> {
  const existing = await getUserByEmail(email);
  if (existing) {
    return (await setUserRole(existing.id, "admin")) ?? existing;
  }

  return createUser(email, "admin");
}

export async function createInvite(
  createdByUserId: string,
  maxUses: number,
  expiresAt: string | null
): Promise<{ invite: InviteRecord; rawCode: string }> {
  const rawCode = generateInviteCode();
  const codeHash = await hashValue(rawCode);
  const now = nowIso();
  const id = crypto.randomUUID();

  const db = getDb();
  if (!db) {
    return memory.createInvite(createdByUserId, maxUses, expiresAt);
  }

  await run(
    `INSERT INTO invite_codes (
      id, code_hash, created_by_user_id, max_uses, used_count, expires_at, revoked_at, created_at
    ) VALUES (?, ?, ?, ?, 0, ?, NULL, ?)`,
    [id, codeHash, createdByUserId, maxUses, expiresAt, now]
  );

  return {
    rawCode,
    invite: {
      id,
      codeHash,
      createdByUserId,
      maxUses,
      usedCount: 0,
      expiresAt,
      revokedAt: null,
      createdAt: now
    }
  };
}

export async function listInvites(limit = 100): Promise<InviteRecord[]> {
  const db = getDb();
  if (!db) {
    return memory.listInvites(limit);
  }

  const rows = await all<InviteRow>(
    `SELECT id, code_hash, created_by_user_id, max_uses, used_count, expires_at, revoked_at, created_at
     FROM invite_codes
     ORDER BY created_at DESC
     LIMIT ?`,
    [limit]
  );

  return rows.map(mapInviteRow);
}

export async function revokeInvite(inviteId: string): Promise<boolean> {
  const db = getDb();
  if (!db) {
    return memory.revokeInvite(inviteId);
  }

  const changed = await run(
    `UPDATE invite_codes
     SET revoked_at = ?
     WHERE id = ? AND revoked_at IS NULL`,
    [nowIso(), inviteId]
  );

  return changed > 0;
}

export async function validateInvite(rawCode: string): Promise<InviteRecord | null> {
  const db = getDb();
  if (!db) {
    return memory.validateInvite(rawCode);
  }

  const codeHash = await hashValue(rawCode);
  const now = nowIso();

  const row = await first<InviteRow>(
    `SELECT id, code_hash, created_by_user_id, max_uses, used_count, expires_at, revoked_at, created_at
     FROM invite_codes
     WHERE code_hash = ?
       AND revoked_at IS NULL
       AND used_count < max_uses
       AND (expires_at IS NULL OR expires_at > ?)
     LIMIT 1`,
    [codeHash, now]
  );

  return row ? mapInviteRow(row) : null;
}

export async function consumeInvite(inviteId: string): Promise<boolean> {
  const db = getDb();
  if (!db) {
    return memory.consumeInvite(inviteId);
  }

  const changed = await run(
    `UPDATE invite_codes
     SET used_count = used_count + 1
     WHERE id = ?
       AND revoked_at IS NULL
       AND used_count < max_uses
       AND (expires_at IS NULL OR expires_at > ?)`,
    [inviteId, nowIso()]
  );

  return changed > 0;
}

export async function issueMagicLinkToken(
  email: string,
  expiryMinutes: number,
  inviteId: string | null = null
): Promise<string> {
  const normalized = normalizeEmail(email);
  const db = getDb();
  if (!db) {
    return memory.issueMagicLinkToken(normalized, expiryMinutes, inviteId);
  }

  const rawToken = generateOpaqueToken();
  const tokenHash = await hashValue(rawToken);
  const now = nowIso();
  const expiresAt = new Date(Date.now() + expiryMinutes * 60_000).toISOString();

  await run(
    `INSERT INTO auth_tokens (id, email, token_hash, invite_id, purpose, expires_at, used_at, created_at)
     VALUES (?, ?, ?, ?, 'login_magic_link', ?, NULL, ?)`,
    [crypto.randomUUID(), normalized, tokenHash, inviteId, expiresAt, now]
  );

  return rawToken;
}

export async function consumeMagicLinkToken(
  rawToken: string
): Promise<{ email: string; inviteId: string | null } | null> {
  const db = getDb();
  if (!db) {
    return memory.consumeMagicLinkToken(rawToken);
  }

  const tokenHash = await hashValue(rawToken);
  const now = nowIso();
  const row = await first<{
    id: string;
    email: string;
    invite_id: string | null;
    used_at: string | null;
    expires_at: string;
  }>(
    `SELECT id, email, invite_id, used_at, expires_at
     FROM auth_tokens
     WHERE token_hash = ?
     LIMIT 1`,
    [tokenHash]
  );

  if (!row || row.used_at || row.expires_at <= now) {
    return null;
  }

  const changed = await run(`UPDATE auth_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL`, [now, row.id]);
  if (!changed) {
    return null;
  }

  return {
    email: row.email,
    inviteId: row.invite_id
  };
}

export async function getSubscription(userId: string): Promise<SubscriptionRecord> {
  const db = getDb();
  if (!db) {
    return memory.getSubscription(userId);
  }

  const row = await first<SubscriptionRow>(
    `SELECT id, user_id, provider, provider_customer_id, provider_subscription_id,
            plan, status, current_period_end, grace_until, manual_plan_expires_at, updated_at
     FROM subscriptions
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  if (row) {
    return mapSubscriptionRow(row);
  }

  const now = nowIso();
  const fallback: SubscriptionRecord = {
    id: crypto.randomUUID(),
    userId,
    provider: "stripe",
    providerCustomerId: null,
    providerSubscriptionId: null,
    plan: "free",
    status: "active",
    currentPeriodEnd: null,
    graceUntil: null,
    manualPlanExpiresAt: null,
    updatedAt: now
  };

  await run(
    `INSERT INTO subscriptions (
      id, user_id, provider, provider_customer_id, provider_subscription_id,
      plan, status, current_period_end, grace_until, manual_plan_expires_at, updated_at
    ) VALUES (?, ?, 'stripe', NULL, NULL, 'free', 'active', NULL, NULL, NULL, ?)
    ON CONFLICT(user_id) DO NOTHING`,
    [fallback.id, userId, now]
  );

  return fallback;
}

export async function upsertSubscription(
  userId: string,
  plan: Plan,
  status: SubscriptionStatus,
  metadata?: {
    provider?: SubscriptionProvider;
    providerCustomerId?: string | null;
    providerSubscriptionId?: string | null;
    currentPeriodEnd?: string | null;
    graceUntil?: string | null;
    manualPlanExpiresAt?: string | null;
  }
): Promise<SubscriptionRecord> {
  const db = getDb();
  if (!db) {
    return memory.upsertSubscription(userId, plan, status, metadata);
  }

  const current = await getSubscription(userId);
  const provider =
    metadata && Object.prototype.hasOwnProperty.call(metadata, "provider")
      ? metadata.provider ?? current.provider
      : current.provider;
  const providerCustomerId =
    metadata && Object.prototype.hasOwnProperty.call(metadata, "providerCustomerId")
      ? metadata.providerCustomerId ?? null
      : current.providerCustomerId;
  const providerSubscriptionId =
    metadata && Object.prototype.hasOwnProperty.call(metadata, "providerSubscriptionId")
      ? metadata.providerSubscriptionId ?? null
      : current.providerSubscriptionId;
  const currentPeriodEnd =
    metadata && Object.prototype.hasOwnProperty.call(metadata, "currentPeriodEnd")
      ? metadata.currentPeriodEnd ?? null
      : current.currentPeriodEnd;
  const graceUntil =
    metadata && Object.prototype.hasOwnProperty.call(metadata, "graceUntil")
      ? metadata.graceUntil ?? null
      : current.graceUntil;
  const manualPlanExpiresAt =
    metadata && Object.prototype.hasOwnProperty.call(metadata, "manualPlanExpiresAt")
      ? metadata.manualPlanExpiresAt ?? null
      : current.manualPlanExpiresAt;
  const next: SubscriptionRecord = {
    ...current,
    provider,
    plan,
    status,
    providerCustomerId,
    providerSubscriptionId,
    currentPeriodEnd,
    graceUntil,
    manualPlanExpiresAt,
    updatedAt: nowIso()
  };

  await run(
    `INSERT INTO subscriptions (
      id, user_id, provider, provider_customer_id, provider_subscription_id,
      plan, status, current_period_end, grace_until, manual_plan_expires_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      provider = excluded.provider,
      provider_customer_id = excluded.provider_customer_id,
      provider_subscription_id = excluded.provider_subscription_id,
      plan = excluded.plan,
      status = excluded.status,
      current_period_end = excluded.current_period_end,
      grace_until = excluded.grace_until,
      manual_plan_expires_at = excluded.manual_plan_expires_at,
      updated_at = excluded.updated_at`,
    [
      next.id,
      next.userId,
      next.provider,
      next.providerCustomerId,
      next.providerSubscriptionId,
      next.plan,
      next.status,
      next.currentPeriodEnd,
      next.graceUntil,
      next.manualPlanExpiresAt,
      next.updatedAt
    ]
  );

  return next;
}

export async function recordBillingEventIfFirst(input: {
  provider: "stripe";
  providerEventId: string;
  eventType: string;
}): Promise<boolean> {
  const db = getDb();
  if (!db) {
    return memory.recordBillingEventIfFirst(input);
  }

  const changed = await run(
    `INSERT INTO billing_event_log (
      id, provider, provider_event_id, event_type, processed_at, status, error_message
    ) VALUES (?, ?, ?, ?, ?, 'received', NULL)
    ON CONFLICT(provider_event_id) DO NOTHING`,
    [
      crypto.randomUUID(),
      input.provider,
      input.providerEventId,
      input.eventType,
      nowIso()
    ]
  );

  return changed > 0;
}

export async function markBillingEventStatus(
  providerEventId: string,
  status: "processed" | "failed",
  errorMessage: string | null
): Promise<void> {
  const db = getDb();
  if (!db) {
    memory.markBillingEventStatus(providerEventId, status, errorMessage);
    return;
  }

  await run(
    `UPDATE billing_event_log
     SET status = ?, error_message = ?, processed_at = ?
     WHERE provider_event_id = ?`,
    [status, errorMessage, nowIso(), providerEventId]
  );
}

export async function getDailyUsage(userId: string, usageDate: string): Promise<DailyUsageRecord> {
  const db = getDb();
  if (!db) {
    return memory.getDailyUsage(userId, usageDate);
  }

  const row = await first<DailyUsageRow>(
    `SELECT id, user_id, usage_date, successful_count, updated_at
     FROM daily_usage
     WHERE user_id = ? AND usage_date = ?
     LIMIT 1`,
    [userId, usageDate]
  );

  if (row) {
    return mapDailyUsageRow(row);
  }

  const record: DailyUsageRecord = {
    id: crypto.randomUUID(),
    userId,
    usageDate,
    successfulCount: 0,
    updatedAt: nowIso()
  };

  await run(
    `INSERT INTO daily_usage (id, user_id, usage_date, successful_count, updated_at)
     VALUES (?, ?, ?, 0, ?)
     ON CONFLICT(user_id, usage_date) DO NOTHING`,
    [record.id, record.userId, record.usageDate, record.updatedAt]
  );

  return record;
}

export async function incrementDailyUsage(userId: string, usageDate: string): Promise<DailyUsageRecord> {
  const result = await incrementDailyUsageWithCap(userId, usageDate);
  return result.usage;
}

export async function incrementDailyUsageWithCap(
  userId: string,
  usageDate: string,
  maxCount?: number
): Promise<{ usage: DailyUsageRecord; incremented: boolean }> {
  const db = getDb();
  if (!db) {
    return memory.incrementDailyUsageWithCap(userId, usageDate, maxCount);
  }

  const now = nowIso();
  const changed = await run(
    maxCount === undefined
      ? `INSERT INTO daily_usage (id, user_id, usage_date, successful_count, updated_at)
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT(user_id, usage_date)
         DO UPDATE SET successful_count = successful_count + 1, updated_at = excluded.updated_at`
      : `INSERT INTO daily_usage (id, user_id, usage_date, successful_count, updated_at)
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT(user_id, usage_date)
         DO UPDATE SET successful_count = successful_count + 1, updated_at = excluded.updated_at
         WHERE daily_usage.successful_count < ?`,
    maxCount === undefined
      ? [crypto.randomUUID(), userId, usageDate, now]
      : [crypto.randomUUID(), userId, usageDate, now, maxCount]
  );

  const usage = await getDailyUsage(userId, usageDate);
  return {
    usage,
    incremented: changed > 0
  };
}

export async function createJob(input: {
  userId: string;
  inputMime: string;
  inputSizeBytes: number;
  status?: AssetJobStatus;
}): Promise<AssetJobRecord> {
  const db = getDb();
  if (!db) {
    return memory.createJob(input);
  }

  const record: AssetJobRecord = {
    id: crypto.randomUUID(),
    userId: input.userId,
    status: input.status ?? "queued",
    inputMime: input.inputMime,
    inputSizeBytes: input.inputSizeBytes,
    outputMime: null,
    outputSizeBytes: null,
    errorCode: null,
    createdAt: nowIso(),
    completedAt: null
  };

  await run(
    `INSERT INTO asset_jobs (
      id, user_id, status, input_mime, input_size_bytes,
      output_mime, output_size_bytes, error_code, created_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, ?, NULL)`,
    [record.id, record.userId, record.status, record.inputMime, record.inputSizeBytes, record.createdAt]
  );

  return record;
}

export async function getJobById(jobId: string): Promise<AssetJobRecord | null> {
  const db = getDb();
  if (!db) {
    return memory.getJobById(jobId);
  }

  const row = await first<AssetJobRow>(
    `SELECT id, user_id, status, input_mime, input_size_bytes,
            output_mime, output_size_bytes, error_code, created_at, completed_at
     FROM asset_jobs
     WHERE id = ?
     LIMIT 1`,
    [jobId]
  );

  return row ? mapAssetJobRow(row) : null;
}

export async function updateJob(
  jobId: string,
  patch: Partial<Pick<AssetJobRecord, "status" | "outputMime" | "outputSizeBytes" | "errorCode" | "completedAt">>
): Promise<AssetJobRecord | null> {
  const db = getDb();
  if (!db) {
    return memory.updateJob(jobId, patch);
  }

  const sets: string[] = [];
  const values: unknown[] = [];

  if (patch.status !== undefined) {
    sets.push("status = ?");
    values.push(patch.status);
  }
  if (patch.outputMime !== undefined) {
    sets.push("output_mime = ?");
    values.push(patch.outputMime);
  }
  if (patch.outputSizeBytes !== undefined) {
    sets.push("output_size_bytes = ?");
    values.push(patch.outputSizeBytes);
  }
  if (patch.errorCode !== undefined) {
    sets.push("error_code = ?");
    values.push(patch.errorCode);
  }
  if (patch.completedAt !== undefined) {
    sets.push("completed_at = ?");
    values.push(patch.completedAt);
  }

  if (!sets.length) {
    const row = await first<AssetJobRow>(
      `SELECT id, user_id, status, input_mime, input_size_bytes,
              output_mime, output_size_bytes, error_code, created_at, completed_at
       FROM asset_jobs
       WHERE id = ?
       LIMIT 1`,
      [jobId]
    );
    return row ? mapAssetJobRow(row) : null;
  }

  values.push(jobId);
  const changed = await run(`UPDATE asset_jobs SET ${sets.join(", ")} WHERE id = ?`, values);
  if (!changed) {
    return null;
  }

  const row = await first<AssetJobRow>(
    `SELECT id, user_id, status, input_mime, input_size_bytes,
            output_mime, output_size_bytes, error_code, created_at, completed_at
     FROM asset_jobs
     WHERE id = ?
     LIMIT 1`,
    [jobId]
  );

  return row ? mapAssetJobRow(row) : null;
}

export async function addHistoryItem(input: {
  userId: string;
  jobId: string;
  originalKey: string;
  outputKey: string;
}): Promise<AssetHistoryRecord> {
  const db = getDb();
  if (!db) {
    return memory.addHistoryItem(input);
  }

  const record: AssetHistoryRecord = {
    id: crypto.randomUUID(),
    userId: input.userId,
    jobId: input.jobId,
    originalKey: input.originalKey,
    outputKey: input.outputKey,
    createdAt: nowIso(),
    deletedAt: null
  };

  await run(
    `INSERT INTO asset_history_items (
      id, job_id, user_id, original_key, output_key, created_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, NULL)`,
    [
      record.id,
      record.jobId,
      record.userId,
      record.originalKey,
      record.outputKey,
      record.createdAt
    ]
  );

  return record;
}

export async function listHistory(
  userId: string,
  limit: number,
  cursor?: string | null
): Promise<{ items: AssetHistoryRecord[]; nextCursor: string | null }> {
  const db = getDb();
  if (!db) {
    return memory.listHistory(userId, limit, cursor);
  }

  const rows = await all<AssetHistoryRow>(
    `SELECT id, job_id, user_id, original_key, output_key, created_at, deleted_at
     FROM asset_history_items
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY created_at DESC`,
    [userId]
  );

  const items = rows.map(mapAssetHistoryRow);
  let start = 0;
  if (cursor) {
    const index = items.findIndex((item) => item.id === cursor);
    if (index >= 0) {
      start = index + 1;
    }
  }

  const page = items.slice(start, start + limit);
  const nextCursor = start + limit < items.length ? page[page.length - 1]?.id ?? null : null;

  return {
    items: page,
    nextCursor
  };
}

export async function getHistoryItemById(userId: string, itemId: string): Promise<AssetHistoryRecord | null> {
  const db = getDb();
  if (!db) {
    const listed = memory.listHistory(userId, 10_000, null).items;
    return listed.find((item) => item.id === itemId) ?? null;
  }

  const row = await first<AssetHistoryRow>(
    `SELECT id, job_id, user_id, original_key, output_key, created_at, deleted_at
     FROM asset_history_items
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL
     LIMIT 1`,
    [itemId, userId]
  );

  return row ? mapAssetHistoryRow(row) : null;
}

export async function softDeleteHistoryItem(userId: string, itemId: string): Promise<boolean> {
  const db = getDb();
  if (!db) {
    return memory.softDeleteHistoryItem(userId, itemId);
  }

  const changed = await run(
    `UPDATE asset_history_items
     SET deleted_at = ?
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [nowIso(), itemId, userId]
  );

  return changed > 0;
}

export async function requestAccountDeletion(userId: string): Promise<AccountDeletionRequestRecord> {
  const db = getDb();
  if (!db) {
    return memory.requestAccountDeletion(userId);
  }

  const existing = await first<AccountDeletionRequestRow>(
    `SELECT id, user_id, requested_at, deadline_at, status, completed_at
     FROM account_deletion_requests
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  if (existing) {
    return mapAccountDeletionRequestRow(existing);
  }

  const now = Date.now();
  const requestedAt = new Date(now).toISOString();
  const deadlineAt = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();

  const record: AccountDeletionRequestRecord = {
    id: crypto.randomUUID(),
    userId,
    requestedAt,
    deadlineAt,
    status: "pending",
    completedAt: null
  };

  await run(
    `INSERT INTO account_deletion_requests (id, user_id, requested_at, deadline_at, status, completed_at)
     VALUES (?, ?, ?, ?, 'pending', NULL)`,
    [record.id, record.userId, record.requestedAt, record.deadlineAt]
  );

  await run(`UPDATE users SET account_status = 'suspended', deactivated_at = ?, updated_at = ? WHERE id = ?`, [
    requestedAt,
    requestedAt,
    userId
  ]);

  logger.info("account_deletion_requested", { userId, deadline: deadlineAt });

  return record;
}

export function resetStoreForTests() {
  memory.resetMemoryStoreForTests();
}

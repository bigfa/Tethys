import { logger } from "@/lib/observability/logger";
import { generateInviteCode, generateOpaqueToken, hashValue } from "@/lib/security/tokens";
import type {
  AccountStatus,
  AccountDeletionRequestRecord,
  AdminUserListItem,
  AssetHistoryRecord,
  AssetJobRecord,
  AssetJobStatus,
  AuthTokenRecord,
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

type HistoryListResult = {
  items: AssetHistoryRecord[];
  nextCursor: string | null;
};

type MemoryBillingEvent = {
  provider: "stripe";
  providerEventId: string;
  eventType: string;
  processedAt: string;
  status: "received" | "processed" | "failed";
  errorMessage: string | null;
};

type MemoryStore = {
  usersById: Map<string, UserRecord>;
  userIdByEmail: Map<string, string>;
  invites: Map<string, InviteRecord>;
  authTokens: Map<string, AuthTokenRecord>;
  subscriptionsByUserId: Map<string, SubscriptionRecord>;
  dailyUsage: Map<string, DailyUsageRecord>;
  jobs: Map<string, AssetJobRecord>;
  history: Map<string, AssetHistoryRecord>;
  accountDeletionRequests: Map<string, AccountDeletionRequestRecord>;
  billingEventsByProviderEventId: Map<string, MemoryBillingEvent>;
};

declare global {
  var __tethysMemoryStore: MemoryStore | undefined;
}

function nowIso() {
  return new Date().toISOString();
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function usageKey(userId: string, usageDate: string) {
  return `${userId}:${usageDate}`;
}

function currentUsageDate() {
  return new Date().toISOString().slice(0, 10);
}

function getStore(): MemoryStore {
  if (!globalThis.__tethysMemoryStore) {
    globalThis.__tethysMemoryStore = {
      usersById: new Map<string, UserRecord>(),
      userIdByEmail: new Map<string, string>(),
      invites: new Map<string, InviteRecord>(),
      authTokens: new Map<string, AuthTokenRecord>(),
      subscriptionsByUserId: new Map<string, SubscriptionRecord>(),
      dailyUsage: new Map<string, DailyUsageRecord>(),
      jobs: new Map<string, AssetJobRecord>(),
      history: new Map<string, AssetHistoryRecord>(),
      accountDeletionRequests: new Map<string, AccountDeletionRequestRecord>(),
      billingEventsByProviderEventId: new Map<string, MemoryBillingEvent>()
    };
  }

  return globalThis.__tethysMemoryStore;
}

export function resetMemoryStoreForTests() {
  globalThis.__tethysMemoryStore = {
    usersById: new Map<string, UserRecord>(),
    userIdByEmail: new Map<string, string>(),
    invites: new Map<string, InviteRecord>(),
    authTokens: new Map<string, AuthTokenRecord>(),
    subscriptionsByUserId: new Map<string, SubscriptionRecord>(),
    dailyUsage: new Map<string, DailyUsageRecord>(),
    jobs: new Map<string, AssetJobRecord>(),
    history: new Map<string, AssetHistoryRecord>(),
    accountDeletionRequests: new Map<string, AccountDeletionRequestRecord>(),
    billingEventsByProviderEventId: new Map<string, MemoryBillingEvent>()
  };
}

export function createUser(email: string, role: Role = "user"): UserRecord {
  const store = getStore();
  const normalized = normalizeEmail(email);
  const existing = getUserByEmail(normalized);
  if (existing) {
    return existing;
  }

  const timestamp = nowIso();
  const user: UserRecord = {
    id: crypto.randomUUID(),
    email: normalized,
    role,
    accountStatus: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
    deactivatedAt: null
  };

  store.usersById.set(user.id, user);
  store.userIdByEmail.set(user.email, user.id);

  const subscription: SubscriptionRecord = {
    id: crypto.randomUUID(),
    userId: user.id,
    provider: "stripe",
    providerCustomerId: null,
    providerSubscriptionId: null,
    plan: "free",
    status: "active",
    currentPeriodEnd: null,
    graceUntil: null,
    manualPlanExpiresAt: null,
    updatedAt: timestamp
  };
  store.subscriptionsByUserId.set(user.id, subscription);

  return user;
}

export function getUserByEmail(email: string): UserRecord | null {
  const store = getStore();
  const normalized = normalizeEmail(email);
  const userId = store.userIdByEmail.get(normalized);
  if (!userId) {
    return null;
  }
  return store.usersById.get(userId) ?? null;
}

export function getUserById(userId: string): UserRecord | null {
  const store = getStore();
  return store.usersById.get(userId) ?? null;
}

export function setUserRole(userId: string, role: Role): UserRecord | null {
  const store = getStore();
  const user = store.usersById.get(userId);
  if (!user) {
    return null;
  }

  const updated: UserRecord = {
    ...user,
    role,
    updatedAt: nowIso()
  };
  store.usersById.set(user.id, updated);
  return updated;
}

export function setUserStatus(userId: string, status: AccountStatus): UserRecord | null {
  const store = getStore();
  const user = store.usersById.get(userId);
  if (!user) {
    return null;
  }

  const now = nowIso();
  const updated: UserRecord = {
    ...user,
    accountStatus: status,
    updatedAt: now
  };
  store.usersById.set(user.id, updated);
  return updated;
}

export function listUsersForAdmin(input: ListUsersForAdminInput): {
  items: AdminUserListItem[];
  nextCursor: string | null;
} {
  const store = getStore();
  const normalizedSearch = input.search?.trim().toLowerCase() ?? "";
  const usageDate = currentUsageDate();
  const cappedLimit = Math.min(Math.max(input.limit, 1), 100);

  const filtered = Array.from(store.usersById.values())
    .filter((user) => {
      if (normalizedSearch && !user.email.toLowerCase().includes(normalizedSearch)) {
        return false;
      }
      if (input.role && user.role !== input.role) {
        return false;
      }
      if (input.status === "active" && user.accountStatus !== "active") {
        return false;
      }
      if (input.status === "suspended" && user.accountStatus !== "suspended") {
        return false;
      }

      const subscription = getSubscription(user.id);
      const effectivePlan: Plan = user.role === "admin" ? "pro" : subscription.plan;
      if (input.plan && effectivePlan !== input.plan) {
        return false;
      }

      return true;
    })
    .sort((left, right) => {
      const createdComparison = right.createdAt.localeCompare(left.createdAt);
      if (createdComparison !== 0) {
        return createdComparison;
      }
      return right.id.localeCompare(left.id);
    })
    .map((user) => {
      const subscription = getSubscription(user.id);
      const usage = store.dailyUsage.get(usageKey(user.id, usageDate));

      return {
        id: user.id,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
        plan: user.role === "admin" ? "pro" : subscription.plan,
        subscriptionStatus: subscription.status,
        subscriptionProvider: subscription.provider,
        manualPlanExpiresAt: subscription.manualPlanExpiresAt,
        todayUsageCount: usage?.successfulCount ?? 0,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        deactivatedAt: user.deactivatedAt
      } satisfies AdminUserListItem;
    });

  let startIndex = 0;
  if (input.cursor) {
    const cursorIndex = filtered.findIndex((item) => `${item.createdAt}|${item.id}` === input.cursor);
    if (cursorIndex >= 0) {
      startIndex = cursorIndex + 1;
    }
  }

  const page = filtered.slice(startIndex, startIndex + cappedLimit);
  const hasMore = startIndex + cappedLimit < filtered.length;
  const nextCursor = hasMore ? `${page[page.length - 1]?.createdAt}|${page[page.length - 1]?.id}` : null;

  return {
    items: page,
    nextCursor
  };
}

export function ensureAdminUser(email: string): UserRecord {
  const existing = getUserByEmail(email);
  if (existing) {
    return setUserRole(existing.id, "admin") ?? existing;
  }

  return createUser(email, "admin");
}

export async function createInvite(createdByUserId: string, maxUses: number, expiresAt: string | null) {
  const store = getStore();
  const rawCode = generateInviteCode();
  const record: InviteRecord = {
    id: crypto.randomUUID(),
    codeHash: await hashValue(rawCode),
    createdByUserId,
    maxUses,
    usedCount: 0,
    expiresAt,
    revokedAt: null,
    createdAt: nowIso()
  };

  store.invites.set(record.id, record);

  return {
    invite: record,
    rawCode
  };
}

export function listInvites(limit = 100): InviteRecord[] {
  const store = getStore();
  return Array.from(store.invites.values())
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, limit);
}

export function revokeInvite(inviteId: string): boolean {
  const store = getStore();
  const invite = store.invites.get(inviteId);
  if (!invite) {
    return false;
  }

  store.invites.set(inviteId, {
    ...invite,
    revokedAt: nowIso()
  });
  return true;
}

export async function validateInvite(rawCode: string): Promise<InviteRecord | null> {
  const store = getStore();
  const hashed = await hashValue(rawCode);
  const now = Date.now();

  for (const invite of store.invites.values()) {
    if (invite.codeHash !== hashed) {
      continue;
    }

    if (invite.revokedAt) {
      return null;
    }

    if (invite.usedCount >= invite.maxUses) {
      return null;
    }

    if (invite.expiresAt && new Date(invite.expiresAt).getTime() <= now) {
      return null;
    }

    return invite;
  }

  return null;
}

export function consumeInvite(inviteId: string): boolean {
  const store = getStore();
  const invite = store.invites.get(inviteId);
  if (!invite) {
    return false;
  }

  if (invite.revokedAt || invite.usedCount >= invite.maxUses) {
    return false;
  }

  store.invites.set(inviteId, {
    ...invite,
    usedCount: invite.usedCount + 1
  });

  return true;
}

export async function issueMagicLinkToken(
  email: string,
  expiryMinutes: number,
  inviteId: string | null = null
): Promise<string> {
  const store = getStore();
  const rawToken = generateOpaqueToken();
  const tokenRecord: AuthTokenRecord = {
    id: crypto.randomUUID(),
    email: normalizeEmail(email),
    tokenHash: await hashValue(rawToken),
    inviteId,
    purpose: "login_magic_link",
    expiresAt: new Date(Date.now() + expiryMinutes * 60_000).toISOString(),
    usedAt: null,
    createdAt: nowIso()
  };

  store.authTokens.set(tokenRecord.id, tokenRecord);
  return rawToken;
}

export async function consumeMagicLinkToken(
  rawToken: string
): Promise<{ email: string; inviteId: string | null } | null> {
  const store = getStore();
  const hashed = await hashValue(rawToken);
  const now = Date.now();

  for (const [id, token] of store.authTokens.entries()) {
    if (token.tokenHash !== hashed) {
      continue;
    }

    if (token.usedAt) {
      return null;
    }

    if (new Date(token.expiresAt).getTime() <= now) {
      return null;
    }

    store.authTokens.set(id, {
      ...token,
      usedAt: nowIso()
    });

    return {
      email: token.email,
      inviteId: token.inviteId
    };
  }

  return null;
}

export function getSubscription(userId: string): SubscriptionRecord {
  const store = getStore();
  const existing = store.subscriptionsByUserId.get(userId);
  if (existing) {
    return existing;
  }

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
    updatedAt: nowIso()
  };
  store.subscriptionsByUserId.set(userId, fallback);
  return fallback;
}

export function upsertSubscription(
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
): SubscriptionRecord {
  const store = getStore();
  const current = getSubscription(userId);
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

  store.subscriptionsByUserId.set(userId, next);
  return next;
}

export function getDailyUsage(userId: string, usageDate: string): DailyUsageRecord {
  const store = getStore();
  const key = usageKey(userId, usageDate);
  const existing = store.dailyUsage.get(key);
  if (existing) {
    return existing;
  }

  const record: DailyUsageRecord = {
    id: crypto.randomUUID(),
    userId,
    usageDate,
    successfulCount: 0,
    updatedAt: nowIso()
  };
  store.dailyUsage.set(key, record);
  return record;
}

export function incrementDailyUsage(userId: string, usageDate: string): DailyUsageRecord {
  return incrementDailyUsageWithCap(userId, usageDate).usage;
}

export function incrementDailyUsageWithCap(
  userId: string,
  usageDate: string,
  maxCount?: number
): { usage: DailyUsageRecord; incremented: boolean } {
  const store = getStore();
  const key = usageKey(userId, usageDate);
  const usage = getDailyUsage(userId, usageDate);

  if (typeof maxCount === "number" && usage.successfulCount >= maxCount) {
    return {
      usage,
      incremented: false
    };
  }

  const next = {
    ...usage,
    successfulCount: usage.successfulCount + 1,
    updatedAt: nowIso()
  };
  store.dailyUsage.set(key, next);
  return {
    usage: next,
    incremented: true
  };
}

export function createJob(input: {
  userId: string;
  inputMime: string;
  inputSizeBytes: number;
  status?: AssetJobStatus;
}): AssetJobRecord {
  const store = getStore();
  const job: AssetJobRecord = {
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

  store.jobs.set(job.id, job);
  return job;
}

export function getJobById(jobId: string): AssetJobRecord | null {
  const store = getStore();
  return store.jobs.get(jobId) ?? null;
}

export function updateJob(
  jobId: string,
  patch: Partial<Pick<AssetJobRecord, "status" | "outputMime" | "outputSizeBytes" | "errorCode" | "completedAt">>
): AssetJobRecord | null {
  const store = getStore();
  const current = store.jobs.get(jobId);
  if (!current) {
    return null;
  }

  const next: AssetJobRecord = {
    ...current,
    ...patch
  };
  store.jobs.set(jobId, next);
  return next;
}

export function addHistoryItem(input: {
  userId: string;
  jobId: string;
  originalKey: string;
  outputKey: string;
}): AssetHistoryRecord {
  const store = getStore();
  const item: AssetHistoryRecord = {
    id: crypto.randomUUID(),
    userId: input.userId,
    jobId: input.jobId,
    originalKey: input.originalKey,
    outputKey: input.outputKey,
    createdAt: nowIso(),
    deletedAt: null
  };

  store.history.set(item.id, item);
  return item;
}

export function listHistory(userId: string, limit: number, cursor?: string | null): HistoryListResult {
  const store = getStore();
  const sorted = [...store.history.values()]
    .filter((item) => item.userId === userId && item.deletedAt === null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  let startIndex = 0;
  if (cursor) {
    const index = sorted.findIndex((entry) => entry.id === cursor);
    if (index >= 0) {
      startIndex = index + 1;
    }
  }

  const items = sorted.slice(startIndex, startIndex + limit);
  const nextCursor = startIndex + limit < sorted.length ? items[items.length - 1]?.id ?? null : null;

  return {
    items,
    nextCursor
  };
}

export function softDeleteHistoryItem(userId: string, itemId: string): boolean {
  const store = getStore();
  const current = store.history.get(itemId);
  if (!current || current.userId !== userId) {
    return false;
  }

  store.history.set(itemId, {
    ...current,
    deletedAt: nowIso()
  });

  return true;
}

export function recordBillingEventIfFirst(input: {
  provider: "stripe";
  providerEventId: string;
  eventType: string;
}): boolean {
  const store = getStore();
  if (store.billingEventsByProviderEventId.has(input.providerEventId)) {
    return false;
  }

  store.billingEventsByProviderEventId.set(input.providerEventId, {
    provider: input.provider,
    providerEventId: input.providerEventId,
    eventType: input.eventType,
    processedAt: nowIso(),
    status: "received",
    errorMessage: null
  });

  return true;
}

export function markBillingEventStatus(
  providerEventId: string,
  status: "processed" | "failed",
  errorMessage: string | null
): void {
  const store = getStore();
  const current = store.billingEventsByProviderEventId.get(providerEventId);
  if (!current) {
    return;
  }

  store.billingEventsByProviderEventId.set(providerEventId, {
    ...current,
    status,
    errorMessage
  });
}

export function requestAccountDeletion(userId: string): AccountDeletionRequestRecord {
  const store = getStore();
  const now = Date.now();
  const deadline = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();

  const existing = store.accountDeletionRequests.get(userId);
  if (existing) {
    return existing;
  }

  const request: AccountDeletionRequestRecord = {
    id: crypto.randomUUID(),
    userId,
    requestedAt: new Date(now).toISOString(),
    deadlineAt: deadline,
    status: "pending",
    completedAt: null
  };

  store.accountDeletionRequests.set(userId, request);

  const user = store.usersById.get(userId);
  if (user) {
    store.usersById.set(userId, {
      ...user,
      accountStatus: "suspended",
      deactivatedAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString()
    });
  }

  logger.info("account_deletion_requested", { userId, deadline });

  return request;
}

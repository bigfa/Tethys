export type Role = "user" | "admin";
export type Plan = "free" | "pro";
export type AccountStatus = "active" | "suspended";

export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled" | "incomplete";

export type UserRecord = {
  id: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  createdAt: string;
  updatedAt: string;
  deactivatedAt: string | null;
};

export type InviteRecord = {
  id: string;
  codeHash: string;
  createdByUserId: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export type AuthTokenRecord = {
  id: string;
  email: string;
  tokenHash: string;
  inviteId: string | null;
  purpose: "login_magic_link";
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
};

export type SubscriptionProvider = "stripe" | "manual";

export type SubscriptionRecord = {
  id: string;
  userId: string;
  provider: SubscriptionProvider;
  providerCustomerId: string | null;
  providerSubscriptionId: string | null;
  plan: Plan;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  graceUntil: string | null;
  manualPlanExpiresAt: string | null;
  updatedAt: string;
};

export type DailyUsageRecord = {
  id: string;
  userId: string;
  usageDate: string;
  successfulCount: number;
  updatedAt: string;
};

export type AssetJobStatus = "queued" | "processing" | "succeeded" | "failed";

export type AssetJobRecord = {
  id: string;
  userId: string;
  status: AssetJobStatus;
  inputMime: string;
  inputSizeBytes: number;
  outputMime: string | null;
  outputSizeBytes: number | null;
  errorCode: string | null;
  createdAt: string;
  completedAt: string | null;
};

export type AssetHistoryRecord = {
  id: string;
  jobId: string;
  userId: string;
  originalKey: string;
  outputKey: string;
  createdAt: string;
  deletedAt: string | null;
};

export type AccountDeletionRequestRecord = {
  id: string;
  userId: string;
  requestedAt: string;
  deadlineAt: string;
  status: "pending" | "processing" | "completed" | "failed";
  completedAt: string | null;
};

export type AdminUserListItem = {
  id: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  plan: Plan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionProvider: SubscriptionProvider;
  manualPlanExpiresAt: string | null;
  todayUsageCount: number;
  createdAt: string;
  updatedAt: string;
  deactivatedAt: string | null;
};

export type ListUsersForAdminInput = {
  search?: string;
  role?: Role;
  plan?: Plan;
  status?: AccountStatus;
  limit: number;
  cursor?: string | null;
};

import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
    accountStatus: text("account_status", { enum: ["active", "suspended"] })
      .notNull()
      .default("active"),
    emailVerifiedAt: text("email_verified_at"),
    deactivatedAt: text("deactivated_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull()
  },
  (table) => ({
    usersEmailUnique: uniqueIndex("users_email_unique").on(table.email)
  })
);

export const inviteCodes = sqliteTable(
  "invite_codes",
  {
    id: text("id").primaryKey(),
    codeHash: text("code_hash").notNull(),
    createdByUserId: text("created_by_user_id").notNull(),
    maxUses: integer("max_uses").notNull(),
    usedCount: integer("used_count").notNull().default(0),
    expiresAt: text("expires_at"),
    revokedAt: text("revoked_at"),
    createdAt: text("created_at").notNull()
  },
  (table) => ({
    inviteCodeHashUnique: uniqueIndex("invite_code_hash_unique").on(table.codeHash),
    inviteCreatedByIdx: index("invite_created_by_idx").on(table.createdByUserId)
  })
);

export const authTokens = sqliteTable(
  "auth_tokens",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull(),
    inviteId: text("invite_id"),
    purpose: text("purpose").notNull(),
    expiresAt: text("expires_at").notNull(),
    usedAt: text("used_at"),
    createdAt: text("created_at").notNull()
  },
  (table) => ({
    authTokenHashUnique: uniqueIndex("auth_token_hash_unique").on(table.tokenHash),
    authEmailIdx: index("auth_email_idx").on(table.email)
  })
);

export const subscriptions = sqliteTable(
  "subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    provider: text("provider").notNull().default("stripe"),
    providerCustomerId: text("provider_customer_id"),
    providerSubscriptionId: text("provider_subscription_id"),
    plan: text("plan", { enum: ["free", "pro"] }).notNull().default("free"),
    status: text("status").notNull().default("active"),
    currentPeriodEnd: text("current_period_end"),
    graceUntil: text("grace_until"),
    manualPlanExpiresAt: text("manual_plan_expires_at"),
    updatedAt: text("updated_at").notNull()
  },
  (table) => ({
    subscriptionUserUnique: uniqueIndex("subscription_user_unique").on(table.userId),
    subscriptionProviderUnique: uniqueIndex("subscription_provider_unique").on(
      table.providerSubscriptionId
    )
  })
);

export const dailyUsage = sqliteTable(
  "daily_usage",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    usageDate: text("usage_date").notNull(),
    successfulCount: integer("successful_count").notNull().default(0),
    updatedAt: text("updated_at").notNull()
  },
  (table) => ({
    usageUnique: uniqueIndex("usage_user_date_unique").on(table.userId, table.usageDate)
  })
);

export const assetJobs = sqliteTable(
  "asset_jobs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    status: text("status").notNull(),
    inputMime: text("input_mime").notNull(),
    inputSizeBytes: integer("input_size_bytes").notNull(),
    outputMime: text("output_mime"),
    outputSizeBytes: integer("output_size_bytes"),
    errorCode: text("error_code"),
    createdAt: text("created_at").notNull(),
    completedAt: text("completed_at")
  },
  (table) => ({
    assetJobsUserIdx: index("asset_jobs_user_idx").on(table.userId),
    assetJobsStatusIdx: index("asset_jobs_status_idx").on(table.status)
  })
);

export const assetHistoryItems = sqliteTable(
  "asset_history_items",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id").notNull(),
    userId: text("user_id").notNull(),
    originalKey: text("original_key").notNull(),
    outputKey: text("output_key").notNull(),
    createdAt: text("created_at").notNull(),
    deletedAt: text("deleted_at")
  },
  (table) => ({
    historyJobUnique: uniqueIndex("history_job_unique").on(table.jobId),
    historyUserIdx: index("history_user_idx").on(table.userId)
  })
);

export const billingEventLog = sqliteTable(
  "billing_event_log",
  {
    id: text("id").primaryKey(),
    provider: text("provider").notNull(),
    providerEventId: text("provider_event_id").notNull(),
    eventType: text("event_type").notNull(),
    processedAt: text("processed_at").notNull(),
    status: text("status").notNull(),
    errorMessage: text("error_message")
  },
  (table) => ({
    billingEventUnique: uniqueIndex("billing_event_unique").on(table.providerEventId)
  })
);

export const accountDeletionRequests = sqliteTable(
  "account_deletion_requests",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    requestedAt: text("requested_at").notNull(),
    deadlineAt: text("deadline_at").notNull(),
    status: text("status").notNull(),
    completedAt: text("completed_at")
  },
  (table) => ({
    accountDeletionUserUnique: uniqueIndex("account_deletion_user_unique").on(table.userId)
  })
);

export const erasureJobs = sqliteTable(
  "erasure_jobs",
  {
    id: text("id").primaryKey(),
    deletionRequestId: text("deletion_request_id").notNull(),
    status: text("status").notNull(),
    attemptCount: integer("attempt_count").notNull().default(0),
    lastError: text("last_error"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull()
  },
  (table) => ({
    erasureJobRequestUnique: uniqueIndex("erasure_job_request_unique").on(table.deletionRequestId)
  })
);

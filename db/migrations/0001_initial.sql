CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  email_verified_at TEXT,
  deactivated_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email);

CREATE TABLE IF NOT EXISTS invite_codes (
  id TEXT PRIMARY KEY NOT NULL,
  code_hash TEXT NOT NULL,
  created_by_user_id TEXT NOT NULL,
  max_uses INTEGER NOT NULL,
  used_count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS invite_code_hash_unique ON invite_codes(code_hash);
CREATE INDEX IF NOT EXISTS invite_created_by_idx ON invite_codes(created_by_user_id);

CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  purpose TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_token_hash_unique ON auth_tokens(token_hash);
CREATE INDEX IF NOT EXISTS auth_email_idx ON auth_tokens(email);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'stripe',
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'active',
  current_period_end TEXT,
  grace_until TEXT,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS subscription_user_unique ON subscriptions(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS subscription_provider_unique ON subscriptions(provider_subscription_id);

CREATE TABLE IF NOT EXISTS daily_usage (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  usage_date TEXT NOT NULL,
  successful_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS usage_user_date_unique ON daily_usage(user_id, usage_date);

CREATE TABLE IF NOT EXISTS asset_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL,
  input_mime TEXT NOT NULL,
  input_size_bytes INTEGER NOT NULL,
  output_mime TEXT,
  output_size_bytes INTEGER,
  error_code TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS asset_jobs_user_idx ON asset_jobs(user_id);
CREATE INDEX IF NOT EXISTS asset_jobs_status_idx ON asset_jobs(status);

CREATE TABLE IF NOT EXISTS asset_history_items (
  id TEXT PRIMARY KEY NOT NULL,
  job_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  original_key TEXT NOT NULL,
  output_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS history_job_unique ON asset_history_items(job_id);
CREATE INDEX IF NOT EXISTS history_user_idx ON asset_history_items(user_id);

CREATE TABLE IF NOT EXISTS billing_event_log (
  id TEXT PRIMARY KEY NOT NULL,
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  processed_at TEXT NOT NULL,
  status TEXT NOT NULL,
  error_message TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS billing_event_unique ON billing_event_log(provider_event_id);

CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  requested_at TEXT NOT NULL,
  deadline_at TEXT NOT NULL,
  status TEXT NOT NULL,
  completed_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS account_deletion_user_unique ON account_deletion_requests(user_id);

CREATE TABLE IF NOT EXISTS erasure_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  deletion_request_id TEXT NOT NULL,
  status TEXT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS erasure_job_request_unique ON erasure_jobs(deletion_request_id);

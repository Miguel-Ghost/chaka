CREATE TABLE accounts (
 id VARCHAR(36) PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE,
 password_hash VARCHAR(256) NOT NULL, display_name VARCHAR(50) NOT NULL,
 role VARCHAR(16) NOT NULL DEFAULT 'STUDENT', verified BOOLEAN NOT NULL DEFAULT FALSE,
 created_at BIGINT NOT NULL, terms_version VARCHAR(20) NOT NULL,
 failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE workspaces (
 user_id VARCHAR(36) PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 state_json TEXT NOT NULL, revision BIGINT NOT NULL DEFAULT 0, updated_at BIGINT NOT NULL
);
CREATE TABLE processed_actions (
 user_id VARCHAR(36) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 action_id VARCHAR(80) NOT NULL, body_hash VARCHAR(64) NOT NULL, created_at BIGINT NOT NULL,
 PRIMARY KEY(user_id, action_id)
);
CREATE TABLE submissions (
 id VARCHAR(60) PRIMARY KEY, user_id VARCHAR(36) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 file_name VARCHAR(100) NOT NULL, mime VARCHAR(30) NOT NULL, size_bytes INTEGER NOT NULL,
 file_data BYTEA NOT NULL, sha256 VARCHAR(64) NOT NULL, created_at BIGINT NOT NULL,
 reviewer_id VARCHAR(36) REFERENCES accounts(id) ON DELETE SET NULL,
 strength VARCHAR(600), improvement VARCHAR(600), reviewed_at BIGINT
);
CREATE INDEX submissions_owner ON submissions(user_id, created_at);
CREATE TABLE account_tokens (
 token_hash VARCHAR(64) PRIMARY KEY, user_id VARCHAR(36) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 kind VARCHAR(16) NOT NULL, expires_at BIGINT NOT NULL
);
CREATE INDEX account_tokens_expiry ON account_tokens(expires_at);
CREATE TABLE mail_outbox (
 id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) REFERENCES accounts(id) ON DELETE CASCADE,
 recipient VARCHAR(254) NOT NULL, subject VARCHAR(160) NOT NULL, body TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, next_attempt BIGINT NOT NULL, sent_at BIGINT,
 created_at BIGINT NOT NULL
);
CREATE TABLE audit_events (
 id VARCHAR(36) PRIMARY KEY, actor_id VARCHAR(36), event VARCHAR(50) NOT NULL,
 target_id VARCHAR(60), created_at BIGINT NOT NULL
);
CREATE INDEX audit_events_time ON audit_events(created_at);
CREATE TABLE billing_orders (
 id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id VARCHAR(80) NOT NULL, plan VARCHAR(16) NOT NULL, amount NUMERIC(10,2) NOT NULL,
 currency VARCHAR(3) NOT NULL, status VARCHAR(24) NOT NULL,
 preference_id VARCHAR(100), checkout_url TEXT, provider_payment_id VARCHAR(80) UNIQUE,
 created_at BIGINT NOT NULL, paid_at BIGINT, expires_at BIGINT, paused_at BIGINT, UNIQUE(user_id,request_id)
);
CREATE TABLE practice_usage (
 user_id VARCHAR(36) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 day_key VARCHAR(10) NOT NULL, used INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id,day_key)
);

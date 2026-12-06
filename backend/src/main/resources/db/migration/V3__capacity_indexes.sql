CREATE INDEX accounts_created ON accounts(created_at DESC,id);
CREATE INDEX billing_owner_status_expiry ON billing_orders(user_id,status,expires_at);
CREATE INDEX mail_delivery_queue ON mail_outbox(sent_at,attempts,next_attempt,created_at);
CREATE INDEX submissions_review_queue ON submissions(reviewed_at,created_at DESC);
CREATE INDEX tokens_owner_kind ON account_tokens(user_id,kind);
CREATE INDEX outbox_owner ON mail_outbox(user_id);
CREATE INDEX submission_reviewer ON submissions(reviewer_id);

ALTER TABLE accounts ADD COLUMN email TEXT;
ALTER TABLE accounts ADD COLUMN stripe_customer TEXT;
CREATE UNIQUE INDEX accounts_customer ON accounts(stripe_customer) WHERE stripe_customer IS NOT NULL;
ALTER TABLE organizer_entitlements ADD COLUMN plan_id TEXT NOT NULL DEFAULT 'organizer';
CREATE TABLE oauth_attempts(state_hash TEXT PRIMARY KEY, return_path TEXT NOT NULL, expires_at INTEGER NOT NULL);

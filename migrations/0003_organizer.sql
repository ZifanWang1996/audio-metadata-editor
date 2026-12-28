CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
-- Written only by a verified billing integration, never by a browser or a checkout return.
CREATE TABLE IF NOT EXISTS organizer_entitlements(account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, paid_until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS presets(id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,name TEXT NOT NULL,operations_json TEXT NOT NULL CHECK(json_valid(operations_json)),created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS preset_owner ON presets(account_id,created_at);
CREATE TABLE IF NOT EXISTS monthly_usage(account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, month TEXT NOT NULL,kind TEXT CHECK(kind IN ('apply','check')), used INTEGER CHECK(used BETWEEN 0 AND 60), PRIMARY KEY(account_id,month,kind));
CREATE TABLE IF NOT EXISTS operation_receipts(account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,key TEXT NOT NULL,kind TEXT NOT NULL,request_hash TEXT NOT NULL,preset_id TEXT,remaining INTEGER,expires_at INTEGER NOT NULL,PRIMARY KEY(account_id,key));
CREATE INDEX IF NOT EXISTS receipts_expiry ON operation_receipts(expires_at);
CREATE TABLE IF NOT EXISTS organizer_rate(account_id TEXT NOT NULL,kind TEXT NOT NULL,minute INTEGER NOT NULL,hits INTEGER NOT NULL,PRIMARY KEY(account_id,kind,minute));
CREATE TRIGGER IF NOT EXISTS preset_limit BEFORE INSERT ON presets WHEN (SELECT count(*) FROM presets WHERE account_id=NEW.account_id)>=10 BEGIN SELECT RAISE(ABORT,'preset_limit'); END;
CREATE TRIGGER IF NOT EXISTS charge_receipt AFTER INSERT ON operation_receipts WHEN NEW.kind IN ('apply','check') BEGIN
 INSERT INTO monthly_usage(account_id,month,kind,used) VALUES(NEW.account_id,strftime('%Y-%m','now'),NEW.kind,1) ON CONFLICT(account_id,month,kind) DO UPDATE SET used=used+1;
 UPDATE operation_receipts SET remaining=60-(SELECT used FROM monthly_usage WHERE account_id=NEW.account_id AND month=strftime('%Y-%m','now') AND kind=NEW.kind) WHERE account_id=NEW.account_id AND key=NEW.key;
END;

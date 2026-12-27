-- A verified first paid period supplies started_at (Unix seconds); renewals retain it.
ALTER TABLE organizer_entitlements ADD COLUMN started_at INTEGER;
CREATE VIEW organizer_usage_window AS
WITH dates AS (
 SELECT account_id, datetime(started_at,'unixepoch') AS anchor,
 date('now','start of month') AS first_day FROM organizer_entitlements WHERE started_at IS NOT NULL
), boundaries AS (
 SELECT *, datetime(first_day, '+' || (min(cast(strftime('%d',anchor) as integer),cast(strftime('%d',first_day,'+1 month','-1 day') as integer))-1) || ' days', '+' || (unixepoch(anchor)-unixepoch(date(anchor))) || ' seconds') AS boundary FROM dates
)
SELECT account_id, strftime('%Y-%m',first_day,CASE WHEN datetime('now')>=boundary THEN '+0 months' ELSE '-1 month' END) AS window_id FROM boundaries;
DROP TRIGGER charge_receipt;
CREATE TRIGGER charge_receipt AFTER INSERT ON operation_receipts WHEN NEW.kind IN ('apply','check') BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM organizer_usage_window WHERE account_id=NEW.account_id) THEN RAISE(ABORT,'missing_subscription_anchor') END;
 INSERT INTO monthly_usage(account_id,month,kind,used) SELECT account_id,window_id,NEW.kind,1 FROM organizer_usage_window WHERE account_id=NEW.account_id ON CONFLICT(account_id,month,kind) DO UPDATE SET used=used+1;
 UPDATE operation_receipts SET remaining=60-(SELECT used FROM monthly_usage JOIN organizer_usage_window USING(account_id) WHERE account_id=NEW.account_id AND month=window_id AND kind=NEW.kind) WHERE account_id=NEW.account_id AND key=NEW.key;
END;

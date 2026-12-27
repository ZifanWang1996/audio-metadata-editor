-- Sandbox orders and payment IDs never share live billing state.
CREATE TABLE waffo_sandbox_orders (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  plan_id TEXT NOT NULL CHECK (plan_id IN ('organizer', 'organizer-year')),
  product_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  session_id TEXT UNIQUE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
-- Waffo delivers the settled charge separately from the activation period.
CREATE TABLE waffo_sandbox_activation (
  order_id TEXT PRIMARY KEY NOT NULL REFERENCES waffo_sandbox_orders(id),
  provider_order_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL,
  period_start INTEGER NOT NULL,
  period_end INTEGER NOT NULL CHECK (period_end > period_start)
);
CREATE TABLE waffo_sandbox_charge (
  payment_id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL REFERENCES waffo_sandbox_orders(id),
  provider_order_id TEXT NOT NULL,
  subscription_id TEXT NOT NULL
);
CREATE INDEX waffo_sandbox_charge_order ON waffo_sandbox_charge(order_id);
CREATE TABLE waffo_sandbox_payments (
  payment_id TEXT PRIMARY KEY NOT NULL,
  order_id TEXT NOT NULL UNIQUE REFERENCES waffo_sandbox_orders(id),
  subscription_id TEXT NOT NULL UNIQUE,
  period_start INTEGER NOT NULL,
  period_end INTEGER NOT NULL CHECK (period_end > period_start)
);

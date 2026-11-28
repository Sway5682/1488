/*
# Create shops tracking table (single-tenant, no auth)

1. New Tables
- `shops`
  - `id` (uuid, primary key, auto-generated)
  - `shop_name` (text, not null) — какой шоп
  - `hung_amount` (numeric, default 0) — на сколько повесил
  - `sent_amount` (numeric, default 0) — за сколько отправил
  - `arrived_amount` (numeric, default 0) — за сколько доехал
  - `refund_method` (text) — метод рефаунда
  - `status` (text, default 'active') — статус записи
  - `created_at` (timestamp) — дата создания
2. Security
- Enable RLS on `shops`.
- Grant SELECT, INSERT, UPDATE, DELETE to `anon` + `authenticated` so the Data API can reach the table.
- Allow anon + authenticated CRUD because the app is intentionally single-user/shared without sign-in.
*/

CREATE TABLE IF NOT EXISTS shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_name text NOT NULL,
  hung_amount numeric NOT NULL DEFAULT 0,
  sent_amount numeric NOT NULL DEFAULT 0,
  arrived_amount numeric NOT NULL DEFAULT 0,
  refund_method text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE shops ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON shops TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_shops" ON shops;
CREATE POLICY "anon_select_shops" ON shops FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_shops" ON shops;
CREATE POLICY "anon_insert_shops" ON shops FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_shops" ON shops;
CREATE POLICY "anon_update_shops" ON shops FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_shops" ON shops;
CREATE POLICY "anon_delete_shops" ON shops FOR DELETE
TO anon, authenticated USING (true);

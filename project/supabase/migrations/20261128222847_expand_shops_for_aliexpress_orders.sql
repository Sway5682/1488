/*
# Expand shop tracking for AliExpress order records

1. Modified table: `shops`
- `platform` (text) — fixed marketplace label, default `AliExpress`.
- `seller_name` (text) — seller name on AliExpress.
- `item_name` (text) — ordered item.
- `screenshot_path` (text) — private storage path for the lot screenshot.
- `recipient_full_name` (text) — recipient full name.
- `recipient_phone` (text) — recipient phone number.
- `recipient_address` (text) — delivery address.
- `payment_method` (text) — fixed payment method, default `Карта`.
- `hung_at` (timestamp) — when the order was placed.
- `sent_at` (timestamp) — when the order was sent.
- `arrived_at` (timestamp) — when the order arrived.

2. Storage
- Create the private `shop-screenshots` bucket for lot screenshots.
- Limit uploads to image files up to 10 MB.
- Allow the no-auth single-tenant app to read, upload, update, and delete only objects in this bucket.

3. Security
- Keep the existing single-tenant RLS policies on `shops`.
- Enable RLS on `storage.objects` policies for the screenshot bucket.
- Screenshots are private objects and are displayed through temporary signed URLs.

4. Compatibility
- Existing shop rows are preserved.
- Existing columns and policies are not removed or renamed.
*/

ALTER TABLE shops ADD COLUMN IF NOT EXISTS platform text NOT NULL DEFAULT 'AliExpress';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS seller_name text NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS item_name text NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS screenshot_path text NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS recipient_full_name text NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS recipient_phone text NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS recipient_address text NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'Карта';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS hung_at timestamptz;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS sent_at timestamptz;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS arrived_at timestamptz;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('shop-screenshots', 'shop-screenshots', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "anon_read_shop_screenshots" ON storage.objects;
CREATE POLICY "anon_read_shop_screenshots" ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'shop-screenshots');

DROP POLICY IF EXISTS "anon_upload_shop_screenshots" ON storage.objects;
CREATE POLICY "anon_upload_shop_screenshots" ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'shop-screenshots');

DROP POLICY IF EXISTS "anon_update_shop_screenshots" ON storage.objects;
CREATE POLICY "anon_update_shop_screenshots" ON storage.objects FOR UPDATE
TO anon, authenticated
USING (bucket_id = 'shop-screenshots')
WITH CHECK (bucket_id = 'shop-screenshots');

DROP POLICY IF EXISTS "anon_delete_shop_screenshots" ON storage.objects;
CREATE POLICY "anon_delete_shop_screenshots" ON storage.objects FOR DELETE
TO anon, authenticated
USING (bucket_id = 'shop-screenshots');

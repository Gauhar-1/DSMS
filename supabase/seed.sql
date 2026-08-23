-- ============================================================
-- Realistic Seed Data for Darkstore Management System
-- ============================================================

-- Enable pgcrypto for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Create Users (auth.users)
-- We use a known namespace UUID for deterministic IDs
WITH users AS (
  SELECT * FROM (VALUES 
    ('admin@darkstore.local', 'Admin User', 'admin', 'b0000000-0000-0000-0000-000000000001'::uuid),
    ('manager@darkstore.local', 'Manager User', 'manager', 'b0000000-0000-0000-0000-000000000002'::uuid),
    ('picker@darkstore.local', 'Picker User', 'picker', 'b0000000-0000-0000-0000-000000000003'::uuid)
  ) AS t (email, full_name, role, id)
)
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  aud,
  role,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
SELECT 
  id,
  '00000000-0000-0000-0000-000000000000'::uuid,
  email,
  extensions.crypt('password123', extensions.gen_salt('bf')),
  now(),
  'authenticated',
  'authenticated',
  jsonb_build_object('provider', 'email', 'providers', array['email'], 'role', role, 'is_active', true),
  jsonb_build_object('full_name', full_name, 'role', role),
  now(),
  now()
FROM users
ON CONFLICT (id) DO UPDATE SET 
  encrypted_password = EXCLUDED.encrypted_password,
  raw_app_meta_data = EXCLUDED.raw_app_meta_data,
  raw_user_meta_data = EXCLUDED.raw_user_meta_data;

-- Note: The trigger `on_auth_user_created` will auto-insert into public.profiles on new inserts.
-- But we'll upsert anyway to ensure role and is_active are correct for existing seeds.
WITH users AS (
  SELECT * FROM (VALUES 
    ('b0000000-0000-0000-0000-000000000001'::uuid, 'Admin User', 'admin'),
    ('b0000000-0000-0000-0000-000000000002'::uuid, 'Manager User', 'manager'),
    ('b0000000-0000-0000-0000-000000000003'::uuid, 'Picker User', 'picker')
  ) AS t (id, full_name, role)
)
INSERT INTO public.profiles (id, full_name, role, is_active)
SELECT id, full_name, role::public.user_role, true
FROM users
ON CONFLICT (id) DO UPDATE SET 
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role,
  is_active = EXCLUDED.is_active;

-- 2. Create Products
WITH products_data AS (
  SELECT * FROM (VALUES 
    ('c0000000-0000-0000-0000-000000000001'::uuid, 'SKU-CEM-50', 'Portland Cement 50kg', 'Building Materials', 'bag', false, 20),
    ('c0000000-0000-0000-0000-000000000002'::uuid, 'SKU-PVC-2IN', 'PVC Pipe 2-inch', 'Plumbing', 'meter', true, 50),
    ('c0000000-0000-0000-0000-000000000003'::uuid, 'SKU-LIT-BAT', 'Lithium Drill Battery 18V', 'Tools', 'piece', false, 5),
    ('c0000000-0000-0000-0000-000000000004'::uuid, 'SKU-NAIL-2IN', 'Steel Nails 2-inch', 'Hardware', 'kg', true, 10),
    ('c0000000-0000-0000-0000-000000000005'::uuid, 'SKU-POP-10', 'Plaster of Paris 10kg', 'Building Materials', 'bag', false, 15),
    ('c0000000-0000-0000-0000-000000000006'::uuid, 'SKU-TAPE-50', 'Masking Tape 50m', 'Supplies', 'roll', false, 30),
    ('c0000000-0000-0000-0000-000000000007'::uuid, 'SKU-SIL-CLR', 'Silicone Sealant Clear', 'Hardware', 'piece', false, 25),
    ('c0000000-0000-0000-0000-000000000008'::uuid, 'SKU-PLY-8X4', 'Plywood Sheet 8x4 18mm', 'Lumber', 'piece', false, 10),
    ('c0000000-0000-0000-0000-000000000009'::uuid, 'SKU-PNT-WHT', 'Emulsion Paint White 20L', 'Paint', 'liter', true, 40),
    ('c0000000-0000-0000-0000-000000000010'::uuid, 'SKU-GRND-115', 'Angle Grinder 115mm', 'Tools', 'piece', false, 2)
  ) AS t(id, sku, name, category, uom, allow_fractional, min_threshold)
)
INSERT INTO public.products (id, sku, name, category, uom, allow_fractional_qty, min_threshold, internal_barcode)
SELECT id, sku, name, category, uom::public.unit_of_measure, allow_fractional, min_threshold, 'INT-' || sku
FROM products_data
ON CONFLICT (id) DO UPDATE SET 
  name = EXCLUDED.name,
  min_threshold = EXCLUDED.min_threshold;

-- 3. Create Store Inventory (Store: STORE-01)
WITH inv_data AS (
  SELECT * FROM (VALUES
    ('c0000000-0000-0000-0000-000000000001'::uuid, 150, 'A-01-01'), -- Cement
    ('c0000000-0000-0000-0000-000000000002'::uuid, 200, 'B-02-04'), -- PVC (Meter)
    ('c0000000-0000-0000-0000-000000000003'::uuid, 8, 'T-01-02'),   -- Battery
    ('c0000000-0000-0000-0000-000000000004'::uuid, 45, 'H-03-01'),  -- Nails
    ('c0000000-0000-0000-0000-000000000005'::uuid, 0, 'A-01-02'),   -- POP (Out of stock)
    ('c0000000-0000-0000-0000-000000000006'::uuid, 120, 'S-01-05'), -- Tape
    ('c0000000-0000-0000-0000-000000000007'::uuid, 60, 'H-04-02'),  -- Silicone
    ('c0000000-0000-0000-0000-000000000008'::uuid, 0, 'L-01-01'),   -- Plywood (Out of stock)
    ('c0000000-0000-0000-0000-000000000009'::uuid, 80, 'P-01-01'),  -- Paint
    ('c0000000-0000-0000-0000-000000000010'::uuid, 3, 'T-02-01')    -- Grinder
  ) AS t(product_id, qty, bin)
)
INSERT INTO public.store_inventory (store_id, product_id, current_stock, reserved_stock, bin_location)
SELECT 'STORE-01', product_id, qty, 0, bin
FROM inv_data
ON CONFLICT (store_id, product_id) DO UPDATE SET 
  current_stock = EXCLUDED.current_stock,
  bin_location = EXCLUDED.bin_location;

-- 4. Create Batches
-- Only for items with stock > 0
WITH batch_data AS (
  SELECT * FROM (VALUES
    ('c0000000-0000-0000-0000-000000000001'::uuid, 'BATCH-CEM-01', 150),
    ('c0000000-0000-0000-0000-000000000002'::uuid, 'BATCH-PVC-01', 200),
    ('c0000000-0000-0000-0000-000000000003'::uuid, 'BATCH-LIT-01', 8),
    ('c0000000-0000-0000-0000-000000000004'::uuid, 'BATCH-NAIL-01', 45),
    ('c0000000-0000-0000-0000-000000000006'::uuid, 'BATCH-TAPE-01', 120),
    ('c0000000-0000-0000-0000-000000000007'::uuid, 'BATCH-SIL-01', 60),
    ('c0000000-0000-0000-0000-000000000009'::uuid, 'BATCH-PNT-01', 80),
    ('c0000000-0000-0000-0000-000000000010'::uuid, 'BATCH-GRND-01', 3)
  ) AS t(product_id, batch_num, qty)
)
INSERT INTO public.inventory_batches (store_id, product_id, batch_number, initial_qty, remaining_qty)
SELECT 'STORE-01', product_id, batch_num, qty, qty
FROM batch_data
ON CONFLICT DO NOTHING; -- Batches don't have a reliable unique constraint on product alone, we just do nothing if re-run

-- 5. Create a fake movement to show up in the audit log
INSERT INTO public.stock_movements (store_id, product_id, quantity_delta, movement_type, reason_code, performed_by, idempotency_key)
VALUES 
  ('STORE-01', 'c0000000-0000-0000-0000-000000000001'::uuid, 150, 'INWARD', 'Received from distributor', 'b0000000-0000-0000-0000-000000000001'::uuid, gen_random_uuid())
ON CONFLICT (idempotency_key) DO NOTHING;

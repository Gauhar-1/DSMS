-- ============================================================
-- Migration 010: Staff Provisioning & Access Control
-- ============================================================

-- 1. Update public.profiles Table
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS store_id TEXT;

-- 2. Sync Trigger to auth.users
CREATE OR REPLACE FUNCTION public.sync_profile_to_auth()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Update auth.users with role and is_active in raw_app_meta_data
  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || 
      jsonb_build_object('role', NEW.role, 'is_active', NEW.is_active)
  WHERE id = NEW.id;
  
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_updated ON public.profiles;
CREATE TRIGGER on_profile_updated
  BEFORE UPDATE OF role, is_active ON public.profiles
  FOR EACH ROW
  WHEN (OLD.role IS DISTINCT FROM NEW.role OR OLD.is_active IS DISTINCT FROM NEW.is_active)
  EXECUTE FUNCTION public.sync_profile_to_auth();

-- Trigger for updated_at if not handled by above
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS profile_updated_at ON public.profiles;
CREATE TRIGGER profile_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. RLS on public.profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
DROP POLICY IF EXISTS profiles_self_select ON public.profiles;
DROP POLICY IF EXISTS profiles_manager_select ON public.profiles;

-- Admin: full access
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'admin')
  WITH CHECK (public.get_user_role() = 'admin');

-- Manager: can view profiles in their store
CREATE POLICY profiles_manager_select ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    public.get_user_role() = 'manager'
    AND store_id IS NOT NULL 
    AND store_id = (SELECT store_id FROM public.profiles p2 WHERE p2.id = auth.uid())
  );

-- Users can read their own profile
CREATE POLICY profiles_self_select ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());


-- 4. Update record_stock_movement RPC to include active check
CREATE OR REPLACE FUNCTION public.record_stock_movement(
  p_store_id        TEXT,
  p_product_id      UUID,
  p_quantity_delta   NUMERIC(12, 3),
  p_movement_type   public.movement_type,
  p_reason_code     TEXT DEFAULT NULL,
  p_reference_id    TEXT DEFAULT NULL,
  p_idempotency_key UUID DEFAULT gen_random_uuid(),
  p_batch_id        UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id         UUID;
  v_product         RECORD;
  v_inventory       RECORD;
  v_existing        RECORD;
  v_abs_delta       NUMERIC(12, 3);
  v_remaining_to_debit NUMERIC(12, 3);
  v_batch           RECORD;
  v_batch_debit     NUMERIC(12, 3);
  v_movement_id     UUID;
  v_new_stock       NUMERIC(12, 3);
BEGIN
  -- Get the calling user
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- ACTIVE CHECK: Ensure user is active
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id AND is_active = true) THEN
    RAISE EXCEPTION 'Account is deactivated or does not exist.';
  END IF;

  -- ============================================================
  -- 1. IDEMPOTENCY CHECK: Skip if this key was already processed
  -- ============================================================
  SELECT id INTO v_existing
  FROM public.stock_movements
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', true,
      'duplicate', true,
      'message', 'Movement already recorded (idempotent skip)',
      'movement_id', v_existing.id
    );
  END IF;

  -- ============================================================
  -- 2. VALIDATE PRODUCT EXISTS & FRACTIONAL QTY RULES
  -- ============================================================
  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found: %', p_product_id;
  END IF;

  -- If product does not allow fractional qty, ensure delta is integer
  IF NOT v_product.allow_fractional_qty THEN
    IF p_quantity_delta != TRUNC(p_quantity_delta) THEN
      RAISE EXCEPTION 'Product "%" (%) does not allow fractional quantities. Got: %',
        v_product.name, v_product.uom, p_quantity_delta;
    END IF;
  END IF;

  -- Delta must not be zero
  IF p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'Quantity delta cannot be zero';
  END IF;

  -- ============================================================
  -- 3. LOCK STORE_INVENTORY ROW (or create if not exists)
  -- ============================================================
  SELECT * INTO v_inventory
  FROM public.store_inventory
  WHERE store_id = p_store_id AND product_id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Auto-create inventory row for this store+product
    INSERT INTO public.store_inventory (store_id, product_id, current_stock, reserved_stock)
    VALUES (p_store_id, p_product_id, 0, 0)
    RETURNING * INTO v_inventory;
  END IF;

  -- ============================================================
  -- 4. CALCULATE NEW STOCK & VALIDATE
  -- ============================================================
  v_new_stock := v_inventory.current_stock + p_quantity_delta;

  IF v_new_stock < 0 THEN
    RAISE EXCEPTION 'Insufficient stock. Current: %, Requested delta: %, Would result in: %',
      v_inventory.current_stock, p_quantity_delta, v_new_stock;
  END IF;

  -- ============================================================
  -- 5. FIFO BATCH LOGIC (for outward movements)
  -- ============================================================
  v_abs_delta := ABS(p_quantity_delta);

  IF p_quantity_delta < 0 THEN
    -- Deducting stock: apply FIFO across batches
    v_remaining_to_debit := v_abs_delta;

    FOR v_batch IN
      SELECT *
      FROM public.inventory_batches
      WHERE store_id = p_store_id
        AND product_id = p_product_id
        AND remaining_qty > 0
      ORDER BY created_at ASC  -- FIFO: oldest first
      FOR UPDATE
    LOOP
      EXIT WHEN v_remaining_to_debit <= 0;

      IF v_batch.remaining_qty >= v_remaining_to_debit THEN
        v_batch_debit := v_remaining_to_debit;
      ELSE
        v_batch_debit := v_batch.remaining_qty;
      END IF;

      UPDATE public.inventory_batches
      SET remaining_qty = remaining_qty - v_batch_debit
      WHERE id = v_batch.id;

      v_remaining_to_debit := v_remaining_to_debit - v_batch_debit;
    END LOOP;

  ELSIF p_quantity_delta > 0 AND p_batch_id IS NOT NULL THEN
    -- Inward stock: increment the specified batch
    UPDATE public.inventory_batches
    SET remaining_qty = remaining_qty + v_abs_delta
    WHERE id = p_batch_id
      AND store_id = p_store_id
      AND product_id = p_product_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Batch not found: %', p_batch_id;
    END IF;
  END IF;

  -- ============================================================
  -- 6. UPDATE STORE INVENTORY (atomic increment/decrement)
  -- ============================================================
  UPDATE public.store_inventory
  SET current_stock = v_new_stock
  WHERE id = v_inventory.id;

  -- ============================================================
  -- 7. INSERT IMMUTABLE LEDGER ENTRY
  -- ============================================================
  INSERT INTO public.stock_movements (
    store_id, product_id, batch_id, quantity_delta,
    movement_type, reason_code, reference_id,
    idempotency_key, performed_by
  )
  VALUES (
    p_store_id, p_product_id, p_batch_id, p_quantity_delta,
    p_movement_type, p_reason_code, p_reference_id,
    p_idempotency_key, v_user_id
  )
  RETURNING id INTO v_movement_id;

  -- ============================================================
  -- 8. RETURN SUCCESS RESPONSE
  -- ============================================================
  RETURN jsonb_build_object(
    'success', true,
    'duplicate', false,
    'movement_id', v_movement_id,
    'new_stock', v_new_stock,
    'product_name', v_product.name,
    'message', format('Stock %s by %s %s',
      CASE WHEN p_quantity_delta > 0 THEN 'increased' ELSE 'decreased' END,
      v_abs_delta,
      v_product.uom
    )
  );

EXCEPTION
  WHEN OTHERS THEN
    RAISE;
END;
$$;

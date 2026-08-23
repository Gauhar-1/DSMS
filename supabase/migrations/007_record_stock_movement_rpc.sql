-- ============================================================
-- Migration 007: record_stock_movement() Atomic RPC
-- ============================================================
-- This function is the ONLY way to modify inventory.
-- Direct UPDATE on store_inventory is forbidden by design.
-- ============================================================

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

    -- Note: if v_remaining_to_debit > 0, it means not all batches had enough qty.
    -- The stock_movements row still records the full delta; batch tracking is best-effort.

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

-- Grant execute to authenticated users (RLS policies control access)
GRANT EXECUTE ON FUNCTION public.record_stock_movement TO authenticated;

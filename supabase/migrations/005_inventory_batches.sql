-- ============================================================
-- Migration 005: Inventory Batches Table
-- ============================================================

CREATE TABLE public.inventory_batches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id        TEXT NOT NULL DEFAULT 'STORE-01',
  product_id      UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  batch_number    TEXT NOT NULL,
  expiry_date     DATE,                                       -- nullable: adhesives, cement, paints
  initial_qty     NUMERIC(12, 3) NOT NULL DEFAULT 0,
  remaining_qty   NUMERIC(12, 3) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Prevent negative batch qty
  CONSTRAINT chk_remaining_qty_non_negative CHECK (remaining_qty >= 0)
);

-- FIFO ordering: oldest batch first
CREATE INDEX idx_batches_fifo ON public.inventory_batches(store_id, product_id, created_at ASC);
CREATE INDEX idx_batches_expiry ON public.inventory_batches(expiry_date) WHERE expiry_date IS NOT NULL;

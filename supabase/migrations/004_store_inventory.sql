-- ============================================================
-- Migration 004: Store Inventory Table
-- ============================================================

CREATE TABLE public.store_inventory (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id        TEXT NOT NULL DEFAULT 'STORE-01',          -- MVP: single store
  product_id      UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  current_stock   NUMERIC(12, 3) NOT NULL DEFAULT 0,
  reserved_stock  NUMERIC(12, 3) NOT NULL DEFAULT 0,
  bin_location    TEXT,                                       -- e.g., 'Aisle-1-Bay-B'
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Prevent negative stock
  CONSTRAINT chk_current_stock_non_negative CHECK (current_stock >= 0),
  -- One row per product per store
  CONSTRAINT uq_store_product UNIQUE (store_id, product_id)
);

-- Index for store-level queries
CREATE INDEX idx_store_inventory_store ON public.store_inventory(store_id);
CREATE INDEX idx_store_inventory_product ON public.store_inventory(product_id);

-- Auto-update updated_at on row change
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_store_inventory_updated_at
  BEFORE UPDATE ON public.store_inventory
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();

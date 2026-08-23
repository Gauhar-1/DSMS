-- ============================================================
-- Migration 006: Stock Movements (Immutable Ledger)
-- ============================================================

CREATE TABLE public.stock_movements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id        TEXT NOT NULL DEFAULT 'STORE-01',
  product_id      UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  batch_id        UUID REFERENCES public.inventory_batches(id),
  quantity_delta   NUMERIC(12, 3) NOT NULL,
  movement_type   public.movement_type NOT NULL,
  reason_code     TEXT,
  reference_id    TEXT,                                       -- PO / Order ID
  idempotency_key UUID NOT NULL UNIQUE,                      -- prevents duplicate requests
  performed_by    UUID NOT NULL REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for common query patterns
CREATE INDEX idx_movements_store_product ON public.stock_movements(store_id, product_id);
CREATE INDEX idx_movements_type ON public.stock_movements(movement_type);
CREATE INDEX idx_movements_performed_by ON public.stock_movements(performed_by);
CREATE INDEX idx_movements_created_at ON public.stock_movements(created_at DESC);
CREATE INDEX idx_movements_idempotency ON public.stock_movements(idempotency_key);

-- IMPORTANT: No UPDATE or DELETE operations should ever be allowed on this table.
-- It is an append-only immutable ledger.

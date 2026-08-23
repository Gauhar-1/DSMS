-- ============================================================
-- Migration 003: Products Table
-- ============================================================

-- Sequence for generating internal barcodes
CREATE SEQUENCE public.internal_barcode_seq START WITH 100001;

CREATE TABLE public.products (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku                 TEXT NOT NULL UNIQUE,
  barcode             TEXT,                                   -- vendor barcode (nullable)
  internal_barcode    TEXT NOT NULL UNIQUE DEFAULT ('DS-' || nextval('public.internal_barcode_seq')::TEXT),
  name                TEXT NOT NULL,
  category            TEXT NOT NULL DEFAULT 'General',
  uom                 public.unit_of_measure NOT NULL DEFAULT 'piece',
  allow_fractional_qty BOOLEAN NOT NULL DEFAULT false,
  min_threshold       NUMERIC(12, 3) NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for common lookups
CREATE INDEX idx_products_sku ON public.products(sku);
CREATE INDEX idx_products_barcode ON public.products(barcode) WHERE barcode IS NOT NULL;
CREATE INDEX idx_products_internal_barcode ON public.products(internal_barcode);
CREATE INDEX idx_products_category ON public.products(category);

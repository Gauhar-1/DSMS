-- ============================================================
-- Migration 009: Enable Supabase Realtime
-- ============================================================

-- Enable realtime publication for live dashboard updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.store_inventory;
ALTER PUBLICATION supabase_realtime ADD TABLE public.stock_movements;

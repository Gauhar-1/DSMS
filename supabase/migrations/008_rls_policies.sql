-- ============================================================
-- Migration 008: Row Level Security Policies
-- ============================================================

-- Helper function to get the current user's role
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- ============================================================
-- PROFILES
-- ============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Admin: full access
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'admin')
  WITH CHECK (public.get_user_role() = 'admin');

-- Users can read their own profile
CREATE POLICY profiles_self_select ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

-- ============================================================
-- PRODUCTS
-- ============================================================
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Admin: full CRUD
CREATE POLICY products_admin_all ON public.products
  FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'admin')
  WITH CHECK (public.get_user_role() = 'admin');

-- Picker: read-only
CREATE POLICY products_picker_select ON public.products
  FOR SELECT
  TO authenticated
  USING (public.get_user_role() IN ('picker', 'manager'));

-- ============================================================
-- STORE_INVENTORY
-- ============================================================
ALTER TABLE public.store_inventory ENABLE ROW LEVEL SECURITY;

-- Admin: full CRUD
CREATE POLICY store_inventory_admin_all ON public.store_inventory
  FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'admin')
  WITH CHECK (public.get_user_role() = 'admin');

-- Picker: read-only
CREATE POLICY store_inventory_picker_select ON public.store_inventory
  FOR SELECT
  TO authenticated
  USING (public.get_user_role() IN ('picker', 'manager'));

-- ============================================================
-- INVENTORY_BATCHES
-- ============================================================
ALTER TABLE public.inventory_batches ENABLE ROW LEVEL SECURITY;

-- Admin: full CRUD
CREATE POLICY inventory_batches_admin_all ON public.inventory_batches
  FOR ALL
  TO authenticated
  USING (public.get_user_role() = 'admin')
  WITH CHECK (public.get_user_role() = 'admin');

-- Picker: read-only
CREATE POLICY inventory_batches_picker_select ON public.inventory_batches
  FOR SELECT
  TO authenticated
  USING (public.get_user_role() IN ('picker', 'manager'));

-- ============================================================
-- STOCK_MOVEMENTS (Immutable Ledger)
-- ============================================================
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- Admin: read all, insert via RPC
CREATE POLICY stock_movements_admin_select ON public.stock_movements
  FOR SELECT
  TO authenticated
  USING (public.get_user_role() = 'admin');

CREATE POLICY stock_movements_admin_insert ON public.stock_movements
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_user_role() = 'admin');

-- Picker: read own movements, insert via RPC
CREATE POLICY stock_movements_picker_select ON public.stock_movements
  FOR SELECT
  TO authenticated
  USING (
    public.get_user_role() IN ('picker', 'manager')
    AND performed_by = auth.uid()
  );

CREATE POLICY stock_movements_picker_insert ON public.stock_movements
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_user_role() IN ('picker', 'manager'));

-- NO UPDATE or DELETE policies on stock_movements — it's immutable

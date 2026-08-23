-- ============================================================
-- Migration 001: Enum Types
-- ============================================================

-- User roles for RBAC
CREATE TYPE public.user_role AS ENUM ('admin', 'picker', 'manager');

-- Units of measurement for products
CREATE TYPE public.unit_of_measure AS ENUM (
  'piece', 'box', 'meter', 'roll', 'kg', 'bag', 'liter'
);

-- Inventory movement types (immutable ledger entries)
CREATE TYPE public.movement_type AS ENUM (
  'INWARD',
  'OUTWARD_PICK',
  'RETURN',
  'DAMAGE',
  'AUDIT_ADJUSTMENT'
);

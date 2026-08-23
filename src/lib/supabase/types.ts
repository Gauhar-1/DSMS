// ============================================================
// Database Types — matches Supabase schema
// ============================================================

export type UserRole = 'admin' | 'picker' | 'manager';

export type UnitOfMeasure = 'piece' | 'box' | 'meter' | 'roll' | 'kg' | 'bag' | 'liter';

export type MovementType = 'INWARD' | 'OUTWARD_PICK' | 'RETURN' | 'DAMAGE' | 'AUDIT_ADJUSTMENT';

// ============================================================
// Table Row Types
// ============================================================

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  created_at: string;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string | null;
  internal_barcode: string;
  name: string;
  category: string;
  uom: UnitOfMeasure;
  allow_fractional_qty: boolean;
  min_threshold: number;
  created_at: string;
}

export interface StoreInventory {
  id: string;
  store_id: string;
  product_id: string;
  current_stock: number;
  reserved_stock: number;
  bin_location: string | null;
  updated_at: string;
}

export interface InventoryBatch {
  id: string;
  store_id: string;
  product_id: string;
  batch_number: string;
  expiry_date: string | null;
  initial_qty: number;
  remaining_qty: number;
  created_at: string;
}

export interface StockMovement {
  id: string;
  store_id: string;
  product_id: string;
  batch_id: string | null;
  quantity_delta: number;
  movement_type: MovementType;
  reason_code: string | null;
  reference_id: string | null;
  idempotency_key: string;
  performed_by: string;
  created_at: string;
}

// ============================================================
// Joined / View Types for UI
// ============================================================

export interface InventoryWithProduct extends StoreInventory {
  products: Product;
}

export interface MovementWithDetails extends StockMovement {
  products: Product;
  profiles: Profile;
}

// ============================================================
// RPC Input / Output Types
// ============================================================

export interface RecordStockMovementInput {
  p_store_id: string;
  p_product_id: string;
  p_quantity_delta: number;
  p_movement_type: MovementType;
  p_reason_code?: string;
  p_reference_id?: string;
  p_idempotency_key: string;
  p_batch_id?: string;
}

export interface RecordStockMovementResult {
  success: boolean;
  duplicate: boolean;
  movement_id: string;
  new_stock?: number;
  product_name?: string;
  message: string;
}

// ============================================================
// UI Constants
// ============================================================

export const UOM_LABELS: Record<UnitOfMeasure, string> = {
  piece: 'Pieces',
  box: 'Boxes',
  meter: 'Meters',
  roll: 'Rolls',
  kg: 'Kilograms',
  bag: 'Bags',
  liter: 'Liters',
};

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  INWARD: 'Inward Stock',
  OUTWARD_PICK: 'Outward Pick',
  RETURN: 'Return',
  DAMAGE: 'Damage',
  AUDIT_ADJUSTMENT: 'Audit Adjustment',
};

export const MOVEMENT_TYPE_COLORS: Record<MovementType, string> = {
  INWARD: 'text-emerald-400',
  OUTWARD_PICK: 'text-amber-400',
  RETURN: 'text-blue-400',
  DAMAGE: 'text-red-400',
  AUDIT_ADJUSTMENT: 'text-purple-400',
};

export const REASON_CODES = [
  'Received from distributor',
  'Customer order fulfillment',
  'Customer return',
  'Damaged in transit',
  'Damaged in warehouse',
  'Expired product',
  'Physical count adjustment',
  'System reconciliation',
  'Quality inspection rejection',
  'Supplier credit return',
  'Other',
] as const;

/** UOMs that only accept whole numbers */
export const INTEGER_ONLY_UOMS: UnitOfMeasure[] = ['piece', 'box', 'bag', 'roll'];

/** UOMs that accept decimal values */
export const FRACTIONAL_UOMS: UnitOfMeasure[] = ['meter', 'kg', 'liter'];

export const DEFAULT_STORE_ID = 'STORE-01';

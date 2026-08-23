import { SupabaseClient } from '@supabase/supabase-js';
import type { MovementType, RecordStockMovementResult } from '@/lib/supabase/types';
import { DEFAULT_STORE_ID } from '@/lib/supabase/types';

export class InventoryService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Fetch a single product's inventory.
   */
  async getProductInventory(productId: string) {
    const { data, error } = await this.supabase
      .from('store_inventory')
      .select('*, products(*)')
      .eq('store_id', DEFAULT_STORE_ID)
      .eq('product_id', productId)
      .single();

    if (error) throw new Error(error.message);
    return data;
  }

  /**
   * Records a stock movement securely via the database RPC.
   */
  async recordMovement(params: {
    productId: string;
    delta: number;
    movementType: MovementType;
    reasonCode: string;
    referenceId?: string;
    idempotencyKey: string;
  }) {
    const { data, error } = await this.supabase.rpc('record_stock_movement', {
      p_store_id: DEFAULT_STORE_ID,
      p_product_id: params.productId,
      p_quantity_delta: params.delta,
      p_movement_type: params.movementType,
      p_reason_code: params.reasonCode,
      p_reference_id: params.referenceId || null,
      p_idempotency_key: params.idempotencyKey,
    });

    if (error) {
      throw new Error(error.message);
    }

    return data as unknown as RecordStockMovementResult;
  }
}

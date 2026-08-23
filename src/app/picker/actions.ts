"use server";

import { createClient } from "@/lib/supabase/server";
import { InventoryService } from "@/services/inventory.service";
import type { MovementType } from "@/lib/supabase/types";

export async function recordStockMovementAction(params: {
  productId: string;
  delta: number;
  movementType: MovementType;
  reasonCode: string;
  referenceId?: string;
  idempotencyKey: string;
}) {
  try {
    const supabase = await createClient();
    const inventoryService = new InventoryService(supabase);
    
    // Check auth
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error("Unauthorized");
    }

    const result = await inventoryService.recordMovement(params);
    return { success: true, data: result };
  } catch (error: any) {
    return { success: false, error: error.message || "An error occurred" };
  }
}

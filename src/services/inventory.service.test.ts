import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { InventoryService } from './inventory.service';

describe('InventoryService Integration Tests', () => {
  let supabase: SupabaseClient;
  let service: InventoryService;
  
  // Product ID from seed: Cement
  const CEMENT_PRODUCT_ID = 'c0000000-0000-0000-0000-000000000001';

  beforeAll(async () => {
    // Initialize Supabase client
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    
    supabase = createClient(supabaseUrl, supabaseKey);
    
    // Sign in as Picker
    const { error } = await supabase.auth.signInWithPassword({
      email: 'picker@darkstore.local',
      password: 'password123',
    });
    
    if (error) {
      throw new Error(`Test setup failed: could not sign in picker: ${error.message}`);
    }

    service = new InventoryService(supabase);
  });

  afterAll(async () => {
    await supabase.auth.signOut();
  });

  it('Test 1: Verify a Picker can successfully call recordMovement for an inward action', async () => {
    const idempotencyKey = crypto.randomUUID();
    
    const result = await service.recordMovement({
      productId: CEMENT_PRODUCT_ID,
      delta: 10,
      movementType: 'INWARD',
      reasonCode: 'Received from distributor',
      idempotencyKey,
    });

    expect(result.success).toBe(true);
    expect(result.duplicate).toBe(false);
    expect(result.new_stock).toBeDefined();
  });

  it('Test 2: Verify the RPC fails if a Picker tries to pick more stock than is currently available', async () => {
    const idempotencyKey = crypto.randomUUID();
    
    // Attempting to pick a huge number that exceeds stock
    await expect(service.recordMovement({
      productId: CEMENT_PRODUCT_ID,
      delta: -999999, // OUTWARD
      movementType: 'OUTWARD_PICK',
      reasonCode: 'Customer order fulfillment',
      idempotencyKey,
    })).rejects.toThrow(/Insufficient stock/);
  });

  it('Test 3: Verify the RPC enforces Idempotency', async () => {
    const idempotencyKey = crypto.randomUUID(); // Use same key for both calls
    
    // First call
    const result1 = await service.recordMovement({
      productId: CEMENT_PRODUCT_ID,
      delta: 5,
      movementType: 'INWARD',
      reasonCode: 'Received from distributor',
      idempotencyKey,
    });
    
    expect(result1.success).toBe(true);
    expect(result1.duplicate).toBe(false);

    // Second call with same key
    const result2 = await service.recordMovement({
      productId: CEMENT_PRODUCT_ID,
      delta: 5,
      movementType: 'INWARD',
      reasonCode: 'Received from distributor',
      idempotencyKey,
    });

    expect(result2.success).toBe(true);
    expect(result2.duplicate).toBe(true);
  });
});

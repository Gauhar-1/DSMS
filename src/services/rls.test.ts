import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

describe('Row Level Security (RLS) Integration Tests', () => {
  let adminClient: SupabaseClient;
  let pickerClient: SupabaseClient;
  
  beforeAll(async () => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    
    // Create two separate clients for admin and picker
    adminClient = createClient(supabaseUrl, supabaseKey);
    pickerClient = createClient(supabaseUrl, supabaseKey);
    
    // Sign in Admin
    const { error: adminError } = await adminClient.auth.signInWithPassword({
      email: 'admin@darkstore.local',
      password: 'password123',
    });
    
    if (adminError) throw new Error(`Test setup failed (admin): ${adminError.message}`);

    // Sign in Picker
    const { error: pickerError } = await pickerClient.auth.signInWithPassword({
      email: 'picker@darkstore.local',
      password: 'password123',
    });
    
    if (pickerError) throw new Error(`Test setup failed (picker): ${pickerError.message}`);
  });

  afterAll(async () => {
    await adminClient.auth.signOut();
    await pickerClient.auth.signOut();
  });

  it('Test 1: Verify an Admin client can INSERT a product', async () => {
    const randomSku = `TEST-SKU-${crypto.randomUUID().substring(0, 8)}`;
    
    const { data, error } = await adminClient
      .from('products')
      .insert({
        sku: randomSku,
        name: 'Test Product (Admin)',
        category: 'Test',
        uom: 'piece',
      })
      .select()
      .single();

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data.sku).toBe(randomSku);
  });

  it('Test 2: Verify a Picker client receives a Permission Denied error when attempting to INSERT a product', async () => {
    const randomSku = `TEST-SKU-${crypto.randomUUID().substring(0, 8)}`;
    
    const { data, error } = await pickerClient
      .from('products')
      .insert({
        sku: randomSku,
        name: 'Test Product (Picker)',
        category: 'Test',
        uom: 'piece',
      })
      .select()
      .single();

    expect(data).toBeNull();
    expect(error).not.toBeNull();
    // Supabase returns 42501 for RLS violations
    expect(error?.code).toBe('42501');
  });
});

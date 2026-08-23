'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { AuthService } from '@/services/auth.service';

const createUserSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['manager', 'picker']),
});

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error('Unauthorized');
  }

  let role;

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();
    if (profile) {
      role = profile.role;
    }

  }

  if (role !== 'admin') {
    throw new Error('Forbidden: Only admins can perform this action');
  }
  
  return user;
}

export async function createUserAccount(formData: FormData) {
  try {
    await requireAdmin();

    const data = {
      fullName: formData.get('fullName'),
      email: formData.get('email'),
      password: formData.get('password'),
      role: formData.get('role'),
    };

    const parsed = createUserSchema.parse(data);
    const supabaseAdmin = createAdminClient();
    const authService = new AuthService(supabaseAdmin);

    await authService.createUserAccount(parsed);

    revalidatePath('/admin/team');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || 'An error occurred' };
  }
}

export async function toggleUserStatus(userId: string, currentStatus: boolean) {
  try {
    const adminUser = await requireAdmin();
    const supabaseAdmin = createAdminClient();
    const authService = new AuthService(supabaseAdmin);

    await authService.toggleUserStatus(userId, currentStatus, adminUser.id);

    revalidatePath('/admin/team');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || 'An error occurred' };
  }
}

export async function updateUserRole(userId: string, newRole: 'manager' | 'picker') {
  try {
    const adminUser = await requireAdmin();
    const supabaseAdmin = createAdminClient();
    const authService = new AuthService(supabaseAdmin);

    await authService.updateUserRole(userId, newRole, adminUser.id);

    revalidatePath('/admin/team');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || 'An error occurred' };
  }
}

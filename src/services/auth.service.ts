import { SupabaseClient } from '@supabase/supabase-js';

export interface CreateUserData {
  fullName: string;
  email: string;
  password?: string;
  role: 'manager' | 'picker';
}

export class AuthService {
  constructor(private supabaseAdmin: SupabaseClient) {}

  /**
   * Log in a user
   */
  async login(email: string, password: string) {
    const { data, error } = await this.supabaseAdmin.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  /**
   * Log out current user
   */
  async logout() {
    const { error } = await this.supabaseAdmin.auth.signOut();
    if (error) throw new Error(error.message);
  }

  /**
   * Provision a new user account (Admin only).
   */
  async createUserAccount(data: CreateUserData) {
    const { data: authData, error: authError } = await this.supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        full_name: data.fullName,
        role: data.role,
      },
      app_metadata: {
        role: data.role,
        is_active: true,
      },
    });

    if (authError) {
      throw new Error(authError.message);
    }

    if (!authData.user) {
      throw new Error('Failed to create user');
    }

    // Upsert into profiles to ensure role/status are in sync
    const { error: profileError } = await this.supabaseAdmin
      .from('profiles')
      .update({
        full_name: data.fullName,
        role: data.role,
        is_active: true,
      })
      .eq('id', authData.user.id);
      
    if (profileError) {
      console.warn('Profile update error (may be ignored if trigger ran):', profileError.message);
    }

    return authData.user;
  }

  /**
   * Toggle a user's active status.
   */
  async toggleUserStatus(userId: string, currentStatus: boolean, adminUserId: string) {
    if (userId === adminUserId) {
      throw new Error('Cannot toggle your own status');
    }

    const newStatus = !currentStatus;

    const { error: updateError } = await this.supabaseAdmin
      .from('profiles')
      .update({ is_active: newStatus })
      .eq('id', userId);

    if (updateError) {
      throw new Error(updateError.message);
    }

    // If deactivated, sign out the user globally
    if (newStatus === false) {
      await this.supabaseAdmin.auth.admin.signOut(userId, 'global');
    }

    return newStatus;
  }

  /**
   * Update a user's role.
   */
  async updateUserRole(userId: string, newRole: 'manager' | 'picker', adminUserId: string) {
    if (userId === adminUserId) {
      throw new Error('Cannot change your own role');
    }

    const { error: updateError } = await this.supabaseAdmin
      .from('profiles')
      .update({ role: newRole })
      .eq('id', userId);

    if (updateError) {
      throw new Error(updateError.message);
    }

    return newRole;
  }
}

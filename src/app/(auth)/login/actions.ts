"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { AuthService } from "@/services/auth.service";

export async function login(email: string, password: string) {
  const supabase = await createClient();
  const authService = new AuthService(supabase);

  try {
    await authService.login(email, password);
  } catch (error: any) {
    return { error: error.message };
  }

  // Clear router cache to ensure the client gets the latest state
  revalidatePath("/", "layout");

  return { success: true };
}

export async function logout() {
  const supabase = await createClient();
  const authService = new AuthService(supabase);
  await authService.logout();
  revalidatePath("/", "layout");
}

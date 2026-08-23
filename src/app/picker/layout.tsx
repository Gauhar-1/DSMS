import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NetworkStatus } from "@/components/network-status";
import type { Profile } from "@/lib/supabase/types";
import { LogOut } from "lucide-react";
import { logout } from "@/app/(auth)/login/actions";

export default async function PickerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const role = user?.app_metadata?.role;
  const isActive = user?.app_metadata?.is_active;
  let fullName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Unknown User';


  if (!role) {
    redirect("/login?reason=setup_pending");
  }

  const profile = {
    id: user.id,
    full_name: fullName,
    role: role as "admin" | "manager" | "picker",
  };

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      <NetworkStatus />
      {/* Minimal header for picker */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-card/80 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg shadow-amber-500/20">
            <span className="text-xs font-bold text-white">DS</span>
          </div>
          <div>
            <h1 className="text-sm font-bold">DarkStore Picker</h1>
            <p className="text-[10px] text-muted-foreground">
              {(profile as Profile).full_name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-400 border border-amber-500/30">
            {(profile as Profile).role.toUpperCase()}
          </span>
          <form action={logout}>
            <button
              type="submit"
              className="p-1.5 hover:bg-muted/50 rounded-md text-muted-foreground hover:text-red-400 transition-colors flex items-center"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}

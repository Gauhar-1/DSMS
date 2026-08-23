import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/sidebar";
import { Header } from "@/components/header";
import { NetworkStatus } from "@/components/network-status";
import type { Profile } from "@/lib/supabase/types";

export default async function AdminLayout({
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

  if (!role || (role !== "admin" && role !== "manager")) {
    redirect("/picker");
  }

  const profile = {
    id: user.id,
    full_name: fullName,
    role: role as "admin" | "manager" | "picker",
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <NetworkStatus />
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header profile={profile as Profile} />
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

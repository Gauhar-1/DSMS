"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Package,
  BarChart3,
  Boxes,
  ArrowLeftRight,
  LayoutDashboard,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  {
    label: "Inventory",
    href: "/admin/inventory",
    icon: Boxes,
  },
  {
    label: "Movements",
    href: "/admin/movements",
    icon: ArrowLeftRight,
  },
  {
    label: "Products",
    href: "/admin/products",
    icon: Package,
  },
  {
    label: "Team",
    href: "/admin/team",
    icon: User,
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      id="admin-sidebar"
      className="hidden lg:flex flex-col w-64 border-r border-border/50 bg-card/50 backdrop-blur-xl"
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-border/50">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/20">
          <LayoutDashboard className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight">DarkStore</h1>
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest">
            Inventory System
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              id={`nav-${item.label.toLowerCase()}`}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-emerald-500/15 text-emerald-400 shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              <item.icon
                className={cn(
                  "h-4.5 w-4.5",
                  isActive ? "text-emerald-400" : "text-muted-foreground"
                )}
              />
              {item.label}
              {isActive && (
                <div className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Stats badge */}
      <div className="mx-3 mb-4 rounded-lg border border-border/50 bg-muted/30 p-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Store: STORE-01</span>
        </div>
        <p className="mt-1 text-[10px] text-muted-foreground/70">
          Construction Materials Hub
        </p>
      </div>
    </aside>
  );
}

"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  UserPlus,
  ShieldAlert,
  ShieldCheck,
  Ban,
  CheckCircle2,
  RefreshCw,
  MoreHorizontal,
} from "lucide-react";
import { AddStaffModal } from "./components/add-staff-modal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toggleUserStatus, updateUserRole } from "./actions";

type Profile = {
  id: string;
  full_name: string;
  role: "admin" | "manager" | "picker";
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export default function TeamManagementPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  
  const supabase = createClient();

  const fetchProfiles = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });

    if (data && !error) {
      setProfiles(data as Profile[]);
    } else {
      console.error("Error fetching profiles:", error);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    if (!confirm(`Are you sure you want to ${currentStatus ? 'block' : 'unblock'} this user?`)) return;
    setLoading(true);
    await toggleUserStatus(id, currentStatus);
    await fetchProfiles();
  };

  const handleUpdateRole = async (id: string, newRole: "manager" | "picker") => {
    if (!confirm(`Are you sure you want to change this user's role to ${newRole}?`)) return;
    setLoading(true);
    await updateUserRole(id, newRole);
    await fetchProfiles();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Team Management
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage staff accounts and access permissions
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchProfiles}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            className="gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500"
          >
            <UserPlus className="h-4 w-4" />
            Add Staff
          </Button>
        </div>
      </div>

      {/* Staff Table */}
      <div className="rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border/50">
              <TableHead className="font-semibold">Full Name</TableHead>
              <TableHead className="font-semibold">Role</TableHead>
              <TableHead className="font-semibold">Status</TableHead>
              <TableHead className="font-semibold">Created Date</TableHead>
              <TableHead className="font-semibold text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i} className="border-border/30">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : profiles.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="h-32 text-center text-muted-foreground"
                >
                  <ShieldAlert className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No staff profiles found.</p>
                </TableCell>
              </TableRow>
            ) : (
              profiles.map((profile) => (
                <TableRow
                  key={profile.id}
                  className="border-border/30 hover:bg-muted/30 transition-colors"
                >
                  {/* Full Name */}
                  <TableCell>
                    <div className="font-medium text-sm">
                      {profile.full_name}
                    </div>
                  </TableCell>

                  {/* Role */}
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-[10px] uppercase tracking-wider ${
                        profile.role === "admin"
                          ? "text-purple-400 border-purple-500/30 bg-purple-500/10"
                          : profile.role === "manager"
                          ? "text-blue-400 border-blue-500/30 bg-blue-500/10"
                          : "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                      }`}
                    >
                      {profile.role}
                    </Badge>
                  </TableCell>

                  {/* Status */}
                  <TableCell>
                    {profile.is_active ? (
                      <Badge variant="outline" className="text-emerald-400 border-emerald-500/30 bg-emerald-500/5 gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-red-400 border-red-500/30 bg-red-500/5 gap-1">
                        <Ban className="h-3 w-3" /> Blocked
                      </Badge>
                    )}
                  </TableCell>

                  {/* Created Date */}
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(profile.created_at).toLocaleDateString()}
                  </TableCell>

                  {/* Actions */}
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                        <span className="sr-only">Open menu</span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 bg-card border-border/50">
                        <DropdownMenuGroup>
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator className="bg-border/50" />
                        
                        {profile.role !== "admin" && (
                          <>
                            {profile.role === "picker" ? (
                              <DropdownMenuItem onClick={() => handleUpdateRole(profile.id, "manager")}>
                                <ShieldCheck className="h-4 w-4 mr-2 text-blue-400" />
                                Promote to Manager
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => handleUpdateRole(profile.id, "picker")}>
                                <ShieldCheck className="h-4 w-4 mr-2 text-emerald-400" />
                                Demote to Picker
                              </DropdownMenuItem>
                            )}

                            <DropdownMenuSeparator className="bg-border/50" />
                            
                            <DropdownMenuItem 
                              className={profile.is_active ? "text-red-400 focus:text-red-400" : "text-emerald-400 focus:text-emerald-400"}
                              onClick={() => handleToggleStatus(profile.id, profile.is_active)}
                            >
                              {profile.is_active ? (
                                <>
                                  <Ban className="h-4 w-4 mr-2" />
                                  Block Account
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-4 w-4 mr-2" />
                                  Unblock Account
                                </>
                              )}
                            </DropdownMenuItem>
                          </>
                        )}
                        {profile.role === "admin" && (
                          <DropdownMenuItem disabled>
                            <ShieldAlert className="h-4 w-4 mr-2" />
                            Admin actions restricted
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <AddStaffModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        onSuccess={() => {
          setIsAddModalOpen(false);
          fetchProfiles();
        }}
      />
    </div>
  );
}

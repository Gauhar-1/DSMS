"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  ArrowUpCircle,
  ArrowDownCircle,
  RotateCcw,
  AlertOctagon,
  ClipboardCheck,
  Search,
  ArrowLeftRight,
} from "lucide-react";
import type { MovementWithDetails, MovementType } from "@/lib/supabase/types";
import {
  MOVEMENT_TYPE_LABELS,
  MOVEMENT_TYPE_COLORS,
} from "@/lib/supabase/types";

const MOVEMENT_ICONS: Record<MovementType, React.ElementType> = {
  INWARD: ArrowUpCircle,
  OUTWARD_PICK: ArrowDownCircle,
  RETURN: RotateCcw,
  DAMAGE: AlertOctagon,
  AUDIT_ADJUSTMENT: ClipboardCheck,
};

export default function MovementsPage() {
  const [movements, setMovements] = useState<MovementWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const supabase = createClient();

  const fetchMovements = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("stock_movements")
      .select("*, products(*), profiles:performed_by(full_name, role)")
      .order("created_at", { ascending: false })
      .limit(200);

    if (data) {
      setMovements(data as unknown as MovementWithDetails[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements]);

  // Realtime subscription for new movements
  useEffect(() => {
    const channel = supabase
      .channel("movements-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "stock_movements" },
        () => {
          fetchMovements();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, fetchMovements]);

  const filtered = movements.filter((m) => {
    if (typeFilter !== "all" && m.movement_type !== typeFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        m.products?.name?.toLowerCase().includes(q) ||
        m.reason_code?.toLowerCase().includes(q) ||
        m.reference_id?.toLowerCase().includes(q) ||
        m.profiles?.full_name?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(d);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Stock Movements
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Immutable audit trail of all inventory changes
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="movement-search"
            placeholder="Search by product, user, reason..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10 bg-muted/30 border-border/50"
          />
        </div>

        <Select value={typeFilter} onValueChange={(v) => v && setTypeFilter(v)}>
          <SelectTrigger
            className="w-[180px] h-10 bg-muted/30 border-border/50"
            id="filter-movement-type"
          >
            <SelectValue placeholder="Movement Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {(
              Object.entries(MOVEMENT_TYPE_LABELS) as [MovementType, string][]
            ).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Movements Table */}
      <div className="rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border/50">
              <TableHead className="font-semibold">Type</TableHead>
              <TableHead className="font-semibold">Product</TableHead>
              <TableHead className="font-semibold text-right">
                Quantity
              </TableHead>
              <TableHead className="font-semibold">Reason</TableHead>
              <TableHead className="font-semibold">Performed By</TableHead>
              <TableHead className="font-semibold">Reference</TableHead>
              <TableHead className="font-semibold">Timestamp</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i} className="border-border/30">
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-32 text-center text-muted-foreground"
                >
                  <ArrowLeftRight className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No movements found</p>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((movement) => {
                const Icon = MOVEMENT_ICONS[movement.movement_type];
                const colorClass =
                  MOVEMENT_TYPE_COLORS[movement.movement_type];
                const isPositive = movement.quantity_delta > 0;

                return (
                  <TableRow
                    key={movement.id}
                    className="border-border/30 hover:bg-muted/30 transition-colors"
                  >
                    {/* Type */}
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 ${colorClass}`} />
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${colorClass} border-current/30`}
                        >
                          {MOVEMENT_TYPE_LABELS[movement.movement_type]}
                        </Badge>
                      </div>
                    </TableCell>

                    {/* Product */}
                    <TableCell>
                      <p className="text-sm font-medium">
                        {movement.products?.name || "Unknown"}
                      </p>
                    </TableCell>

                    {/* Quantity Delta */}
                    <TableCell className="text-right">
                      <span
                        className={`font-bold tabular-nums ${
                          isPositive ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {isPositive ? "+" : ""}
                        {movement.quantity_delta}
                      </span>
                    </TableCell>

                    {/* Reason */}
                    <TableCell>
                      <p className="text-sm text-muted-foreground max-w-[200px] truncate">
                        {movement.reason_code || "—"}
                      </p>
                    </TableCell>

                    {/* Performed By */}
                    <TableCell>
                      <p className="text-sm">
                        {movement.profiles?.full_name || "System"}
                      </p>
                    </TableCell>

                    {/* Reference */}
                    <TableCell>
                      <p className="text-xs font-mono text-muted-foreground">
                        {movement.reference_id || "—"}
                      </p>
                    </TableCell>

                    {/* Timestamp */}
                    <TableCell>
                      <p className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(movement.created_at)}
                      </p>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

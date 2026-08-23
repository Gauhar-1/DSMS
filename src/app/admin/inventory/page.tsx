"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Search,
  AlertTriangle,
  QrCode,
  SlidersHorizontal,
  RefreshCw,
  Package,
  MapPin,
  Calendar,
} from "lucide-react";
import { BarcodeLabelModal } from "./components/barcode-label-modal";
import { StockAdjustmentModal } from "./components/stock-adjustment-modal";
import { sanitizeSearchQuery } from "@/lib/sanitize";
import { LiveAuditFeed } from "./components/live-audit-feed";
import type {
  InventoryWithProduct,
  UnitOfMeasure,
  InventoryBatch,
} from "@/lib/supabase/types";
import { UOM_LABELS } from "@/lib/supabase/types";

export default function InventoryPage() {
  const [inventory, setInventory] = useState<InventoryWithProduct[]>([]);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [uomFilter, setUomFilter] = useState<string>("all");
  const [stockFilter, setStockFilter] = useState<string>("all");
  const [categories, setCategories] = useState<string[]>([]);
  const [barcodeModalItem, setBarcodeModalItem] =
    useState<InventoryWithProduct | null>(null);
  const [adjustmentModalItem, setAdjustmentModalItem] =
    useState<InventoryWithProduct | null>(null);

  const supabase = createClient();

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("store_inventory")
      .select("*, products(*)")
      .order("updated_at", { ascending: false });

    if (data) {
      setInventory(data as unknown as InventoryWithProduct[]);
      const cats = [
        ...new Set(
          (data as unknown as InventoryWithProduct[]).map(
            (item) => item.products.category
          )
        ),
      ];
      setCategories(cats);
    }

    const { data: batchData } = await supabase
      .from("inventory_batches")
      .select("*")
      .gt("remaining_qty", 0)
      .order("created_at", { ascending: true });

    if (batchData) {
      setBatches(batchData as InventoryBatch[]);
    }

    setLoading(false);
  }, [supabase]);

  // Initial fetch
  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("inventory-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "store_inventory" },
        () => {
          fetchInventory();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, fetchInventory]);

  // Filtered inventory
  const filteredInventory = useMemo(() => {
    let result = inventory;

    if (searchQuery) {
      const q = sanitizeSearchQuery(searchQuery).toLowerCase();
      result = result.filter(
        (item) =>
          item.products.name.toLowerCase().includes(q) ||
          item.products.sku.toLowerCase().includes(q) ||
          item.products.internal_barcode.toLowerCase().includes(q) ||
          (item.products.barcode &&
            item.products.barcode.toLowerCase().includes(q)) ||
          (item.bin_location && item.bin_location.toLowerCase().includes(q))
      );
    }

    if (categoryFilter !== "all") {
      result = result.filter(
        (item) => item.products.category === categoryFilter
      );
    }

    if (uomFilter !== "all") {
      result = result.filter((item) => item.products.uom === uomFilter);
    }

    if (stockFilter === "low") {
      result = result.filter(
        (item) => item.current_stock <= item.products.min_threshold
      );
    } else if (stockFilter === "out") {
      result = result.filter((item) => item.current_stock === 0);
    } else if (stockFilter === "ok") {
      result = result.filter(
        (item) => item.current_stock > item.products.min_threshold
      );
    }

    return result;
  }, [inventory, searchQuery, categoryFilter, uomFilter, stockFilter]);

  const getBatchesForProduct = (productId: string) =>
    batches.filter((b) => b.product_id === productId);

  const getStockStatus = (item: InventoryWithProduct) => {
    if (item.current_stock === 0) return "out";
    if (item.current_stock <= item.products.min_threshold) return "low";
    return "ok";
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 h-[calc(100vh-theme(spacing.14)-theme(spacing.8))]">
      <div className="xl:col-span-3 flex flex-col space-y-6 h-full overflow-hidden">
        {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Inventory Overview
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time stock levels across all products
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchInventory}
          className="gap-2"
          id="refresh-inventory"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="inventory-search"
            placeholder="Search by name, SKU, barcode, or bin..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10 bg-muted/30 border-border/50"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <SlidersHorizontal className="h-4 w-4 text-muted-foreground hidden sm:block" />

          <Select value={categoryFilter} onValueChange={(v) => v && setCategoryFilter(v)}>
            <SelectTrigger
              className="w-[140px] h-10 bg-muted/30 border-border/50"
              id="filter-category"
            >
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={uomFilter} onValueChange={(v) => v && setUomFilter(v)}>
            <SelectTrigger
              className="w-[130px] h-10 bg-muted/30 border-border/50"
              id="filter-uom"
            >
              <SelectValue placeholder="UOM" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All UOM</SelectItem>
              {(Object.keys(UOM_LABELS) as UnitOfMeasure[]).map((uom) => (
                <SelectItem key={uom} value={uom}>
                  {UOM_LABELS[uom]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={stockFilter} onValueChange={(v) => v && setStockFilter(v)}>
            <SelectTrigger
              className="w-[140px] h-10 bg-muted/30 border-border/50"
              id="filter-stock-status"
            >
              <SelectValue placeholder="Stock Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stock</SelectItem>
              <SelectItem value="ok">In Stock</SelectItem>
              <SelectItem value="low">Low Stock</SelectItem>
              <SelectItem value="out">Out of Stock</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Inventory Count */}
      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span>
          Showing{" "}
          <span className="text-foreground font-medium">
            {filteredInventory.length}
          </span>{" "}
          of {inventory.length} products
        </span>
        <div className="flex gap-2">
          <Badge variant="outline" className="text-emerald-400 border-emerald-500/30">
            {inventory.filter((i) => getStockStatus(i) === "ok").length} In
            Stock
          </Badge>
          <Badge variant="outline" className="text-amber-400 border-amber-500/30">
            {inventory.filter((i) => getStockStatus(i) === "low").length} Low
          </Badge>
          <Badge variant="outline" className="text-red-400 border-red-500/30">
            {inventory.filter((i) => getStockStatus(i) === "out").length} Out
          </Badge>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="flex-1 overflow-auto rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border/50">
              <TableHead className="font-semibold">Product</TableHead>
              <TableHead className="font-semibold">SKU / Barcode</TableHead>
              <TableHead className="font-semibold">UOM</TableHead>
              <TableHead className="font-semibold text-right">
                Current Stock
              </TableHead>
              <TableHead className="font-semibold text-right">
                Reserved
              </TableHead>
              <TableHead className="font-semibold">Bin Location</TableHead>
              <TableHead className="font-semibold">Batch / Expiry</TableHead>
              <TableHead className="font-semibold text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i} className="border-border/30">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : filteredInventory.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="h-32 text-center text-muted-foreground"
                >
                  <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No inventory items found</p>
                </TableCell>
              </TableRow>
            ) : (
              filteredInventory.map((item) => {
                const status = getStockStatus(item);
                const productBatches = getBatchesForProduct(item.product_id);
                const hasExpiringBatch = productBatches.some(
                  (b) =>
                    b.expiry_date &&
                    new Date(b.expiry_date) <
                      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                );

                return (
                  <TableRow
                    key={item.id}
                    className="border-border/30 hover:bg-muted/30 transition-colors"
                  >
                    {/* Product Name & Category */}
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">
                          {item.products.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.products.category}
                        </p>
                      </div>
                    </TableCell>

                    {/* SKU & Barcodes */}
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="text-xs font-mono text-foreground">
                          {item.products.sku}
                        </p>
                        <p className="text-[10px] font-mono text-muted-foreground">
                          INT: {item.products.internal_barcode}
                        </p>
                        {item.products.barcode && (
                          <p className="text-[10px] font-mono text-muted-foreground">
                            VND: {item.products.barcode}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    {/* UOM */}
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase tracking-wider"
                      >
                        {item.products.uom}
                      </Badge>
                    </TableCell>

                    {/* Current Stock */}
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span
                          className={`font-bold tabular-nums ${
                            status === "out"
                              ? "text-red-400"
                              : status === "low"
                              ? "text-amber-400"
                              : "text-emerald-400"
                          }`}
                        >
                          {item.current_stock}
                        </span>
                        {status === "low" && (
                          <Tooltip>
                            <TooltipTrigger>
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                            </TooltipTrigger>
                            <TooltipContent>
                              Below minimum threshold (
                              {item.products.min_threshold})
                            </TooltipContent>
                          </Tooltip>
                        )}
                        {status === "out" && (
                          <Badge
                            variant="destructive"
                            className="text-[10px] px-1.5"
                          >
                            OUT
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    {/* Reserved Stock */}
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {item.reserved_stock}
                    </TableCell>

                    {/* Bin Location */}
                    <TableCell>
                      {item.bin_location ? (
                        <div className="flex items-center gap-1 text-xs">
                          <MapPin className="h-3 w-3 text-muted-foreground" />
                          <span className="font-mono">
                            {item.bin_location}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground/50">
                          —
                        </span>
                      )}
                    </TableCell>

                    {/* Batch / Expiry */}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {productBatches.length > 0 ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] gap-1"
                          >
                            {productBatches.length} batch
                            {productBatches.length > 1 ? "es" : ""}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground/50">
                            —
                          </span>
                        )}
                        {hasExpiringBatch && (
                          <Tooltip>
                            <TooltipTrigger>
                              <Calendar className="h-3.5 w-3.5 text-red-400" />
                            </TooltipTrigger>
                            <TooltipContent>
                              Has batch expiring within 30 days
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setBarcodeModalItem(item)}
                                id={`barcode-${item.id}`}
                              >
                                <QrCode className="h-4 w-4" />
                              </Button>
                            }
                          />
                          <TooltipContent>Generate Label</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => setAdjustmentModalItem(item)}
                                id={`adjust-${item.id}`}
                              >
                                <SlidersHorizontal className="h-4 w-4" />
                              </Button>
                            }
                          />
                          <TooltipContent>Stock Adjustment</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modals */}
      {barcodeModalItem && (
        <BarcodeLabelModal
          item={barcodeModalItem}
          onClose={() => setBarcodeModalItem(null)}
        />
      )}
      {adjustmentModalItem && (
        <StockAdjustmentModal
          item={adjustmentModalItem}
          onClose={() => setAdjustmentModalItem(null)}
          onSuccess={fetchInventory}
        />
      )}
      </div>
      
      {/* Live Feed Sidebar */}
      <div className="hidden xl:block h-full overflow-hidden">
        <LiveAuditFeed />
      </div>
    </div>
  );
}

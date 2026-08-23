"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  MapPin,
  Package,
  Layers,
  AlertTriangle,
  Calendar,
} from "lucide-react";
import type {
  Product,
  StoreInventory,
  InventoryBatch,
} from "@/lib/supabase/types";
import { UOM_LABELS } from "@/lib/supabase/types";

interface ProductCardProps {
  product: Product;
  inventory: StoreInventory | null;
  oldestBatch: InventoryBatch | null;
}

export function ProductCard({
  product,
  inventory,
  oldestBatch,
}: ProductCardProps) {
  const isLowStock =
    inventory && inventory.current_stock <= product.min_threshold;
  const isOutOfStock = inventory && inventory.current_stock === 0;
  const hasExpiry =
    oldestBatch?.expiry_date &&
    new Date(oldestBatch.expiry_date) <
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-sm overflow-hidden">
      {/* Status bar */}
      <div
        className={`h-1.5 ${
          isOutOfStock
            ? "bg-red-500"
            : isLowStock
            ? "bg-amber-500"
            : "bg-emerald-500"
        }`}
      />

      <CardContent className="p-4 space-y-4">
        {/* Product Name & UOM */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold leading-tight">{product.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-mono text-muted-foreground">
                {product.sku}
              </span>
              <Badge
                variant="outline"
                className="text-[10px] uppercase tracking-wider"
              >
                {UOM_LABELS[product.uom]}
              </Badge>
            </div>
          </div>

          {/* Current Stock */}
          <div className="text-right">
            <p
              className={`text-3xl font-bold tabular-nums ${
                isOutOfStock
                  ? "text-red-400"
                  : isLowStock
                  ? "text-amber-400"
                  : "text-emerald-400"
              }`}
            >
              {inventory?.current_stock ?? 0}
            </p>
            <p className="text-[10px] text-muted-foreground uppercase">
              in stock
            </p>
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-2 gap-3">
          {/* Bin Location */}
          <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-3 py-2.5">
            <MapPin className="h-4 w-4 text-blue-400 shrink-0" />
            <div>
              <p className="text-[10px] text-muted-foreground uppercase">Bin</p>
              <p className="text-sm font-mono font-medium">
                {inventory?.bin_location || "—"}
              </p>
            </div>
          </div>

          {/* Internal Barcode */}
          <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-3 py-2.5">
            <Package className="h-4 w-4 text-purple-400 shrink-0" />
            <div>
              <p className="text-[10px] text-muted-foreground uppercase">
                Barcode
              </p>
              <p className="text-sm font-mono font-medium truncate">
                {product.internal_barcode}
              </p>
            </div>
          </div>
        </div>

        {/* Alerts */}
        <div className="space-y-2">
          {/* FIFO Batch Alert */}
          {oldestBatch && (
            <div className="flex items-center gap-2 rounded-lg bg-blue-500/10 border border-blue-500/20 px-3 py-2">
              <Layers className="h-4 w-4 text-blue-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-blue-400">
                  FIFO: Pick from oldest batch first
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Batch: {oldestBatch.batch_number} — Remaining:{" "}
                  {oldestBatch.remaining_qty}
                </p>
              </div>
            </div>
          )}

          {/* Expiry Warning */}
          {hasExpiry && oldestBatch?.expiry_date && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
              <Calendar className="h-4 w-4 text-red-400 shrink-0" />
              <div>
                <p className="text-xs font-medium text-red-400">
                  ⚠ Expiring Soon
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Expires:{" "}
                  {new Date(oldestBatch.expiry_date).toLocaleDateString(
                    "en-IN"
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Low Stock Warning */}
          {isLowStock && !isOutOfStock && (
            <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <p className="text-xs text-amber-400">
                Low stock — below minimum threshold ({product.min_threshold})
              </p>
            </div>
          )}

          {isOutOfStock && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
              <p className="text-xs text-red-400 font-medium">
                OUT OF STOCK — Immediate replenishment needed
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScannerInput } from "./components/scanner-input";
import { ProductCard } from "./components/product-card";
import { ActionControls } from "./components/action-controls";
import { feedbackSuccess, feedbackError } from "@/lib/audio-feedback";
import { toast } from "sonner";
import { ScanBarcode, PackageSearch, Search, MapPin, Package } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { sanitizeSearchQuery } from "@/lib/sanitize";
import type {
  Product,
  StoreInventory,
  InventoryBatch,
  InventoryWithProduct
} from "@/lib/supabase/types";
import { DEFAULT_STORE_ID } from "@/lib/supabase/types";

export default function PickerPage() {
  const [product, setProduct] = useState<Product | null>(null);
  const [inventory, setInventory] = useState<StoreInventory | null>(null);
  const [oldestBatch, setOldestBatch] = useState<InventoryBatch | null>(null);
  const [scanning, setScanning] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const [catalog, setCatalog] = useState<InventoryWithProduct[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const supabase = createClient();

  const fetchCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    const { data } = await supabase
      .from("store_inventory")
      .select("*, products(*)")
      .eq("store_id", DEFAULT_STORE_ID)
      .order("updated_at", { ascending: false });

    if (data) {
      setCatalog(data as unknown as InventoryWithProduct[]);
    }
    setLoadingCatalog(false);
  }, [supabase]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const selectProduct = async (foundProduct: Product, invData?: StoreInventory) => {
    setProduct(foundProduct);

    if (invData) {
      setInventory(invData);
    } else {
      const { data: fetchInv } = await supabase
        .from("store_inventory")
        .select("*")
        .eq("store_id", DEFAULT_STORE_ID)
        .eq("product_id", foundProduct.id)
        .single();
      setInventory((fetchInv as StoreInventory) || null);
    }

    const { data: batchData } = await supabase
      .from("inventory_batches")
      .select("*")
      .eq("store_id", DEFAULT_STORE_ID)
      .eq("product_id", foundProduct.id)
      .gt("remaining_qty", 0)
      .order("created_at", { ascending: true })
      .limit(1);

    setOldestBatch(
      batchData && batchData.length > 0
        ? (batchData[0] as InventoryBatch)
        : null
    );

    setSheetOpen(true);
  };

  const lookupProduct = useCallback(
    async (barcode: string) => {
      setScanning(true);

      const { data: products } = await supabase
        .from("products")
        .select("*")
        .or(
          `internal_barcode.eq.${barcode},barcode.eq.${barcode},sku.eq.${barcode}`
        )
        .limit(1);

      if (!products || products.length === 0) {
        toast.error("Product not found", {
          description: `No product matches barcode: ${barcode}`,
        });
        feedbackError();
        setScanning(false);
        return;
      }

      feedbackSuccess();
      toast.success(`Found: ${products[0].name}`);
      await selectProduct(products[0] as Product);
      setScanning(false);
    },
    [supabase]
  );

  const handleRefresh = useCallback(() => {
    if (product) {
      selectProduct(product);
    }
    fetchCatalog();
  }, [product, fetchCatalog]);

  const filteredCatalog = useMemo(() => {
    if (!searchQuery) return catalog;
    const q = sanitizeSearchQuery(searchQuery).toLowerCase();
    return catalog.filter(
      (item) =>
        item.products.name.toLowerCase().includes(q) ||
        item.products.sku.toLowerCase().includes(q) ||
        item.products.internal_barcode.toLowerCase().includes(q) ||
        (item.products.barcode &&
          item.products.barcode.toLowerCase().includes(q)) ||
        (item.bin_location && item.bin_location.toLowerCase().includes(q))
    );
  }, [catalog, searchQuery]);

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <div className="flex-none p-4 max-w-lg mx-auto w-full space-y-4 bg-background z-10 shadow-sm relative">
        {/* Scanner */}
        <ScannerInput onScan={lookupProduct} disabled={scanning} />

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search catalog..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-12 bg-card/50 backdrop-blur-sm border-border/50 text-base"
          />
        </div>
      </div>

      {/* Catalog List */}
      <div className="flex-1 overflow-y-auto px-4 pb-24 max-w-lg mx-auto w-full space-y-2 pt-2">
        {loadingCatalog ? (
          <div className="text-center py-8 text-muted-foreground text-sm flex items-center justify-center gap-2">
            <div className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
            Loading catalog...
          </div>
        ) : filteredCatalog.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
            <PackageSearch className="h-10 w-10 mb-3 opacity-20" />
            <p className="text-sm">No products found.</p>
          </div>
        ) : (
          filteredCatalog.map((item) => (
            <div
              key={item.id}
              onClick={() => selectProduct(item.products, item)}
              className="flex items-center justify-between p-3 rounded-xl border border-border/40 bg-card/40 hover:bg-muted/50 cursor-pointer active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="h-10 w-10 shrink-0 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                  <Package className="h-5 w-5 text-emerald-500/70" />
                </div>
                <div className="truncate">
                  <p className="font-semibold text-sm truncate">{item.products.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 rounded">
                      {item.products.sku}
                    </span>
                    {item.bin_location && (
                      <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {item.bin_location}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 ml-3">
                <p className="text-lg font-bold tabular-nums">
                  {item.current_stock}
                </p>
                <p className="text-[10px] uppercase text-muted-foreground">
                  {item.products.uom}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Action Drawer */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl pt-8 pb-8 sm:max-w-lg sm:mx-auto max-h-[90vh] overflow-y-auto px-4">
          <SheetHeader className="sr-only">
            <SheetTitle>Product Details</SheetTitle>
            <SheetDescription>View and adjust stock for this product.</SheetDescription>
          </SheetHeader>
          
          {product && (
            <div className="space-y-4">
              <ProductCard
                product={product}
                inventory={inventory}
                oldestBatch={oldestBatch}
              />
              <ActionControls product={product} onSuccess={() => {
                 handleRefresh();
                 // Keep sheet open so they can do another action, or close it?
                 // usually good to close it after success
                 setSheetOpen(false);
              }} />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

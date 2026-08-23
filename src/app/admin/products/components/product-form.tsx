"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import type { Product, UnitOfMeasure } from "@/lib/supabase/types";
import { UOM_LABELS } from "@/lib/supabase/types";
import { sanitizeTextInput } from "@/lib/sanitize";

interface ProductFormModalProps {
  product: Product | null; // null for create, Product for edit
  onClose: () => void;
  onSuccess: () => void;
}

const CATEGORIES = [
  "General",
  "Cement & Concrete",
  "Steel & Iron",
  "Plumbing",
  "Electrical",
  "Paints & Coatings",
  "Hardware & Fasteners",
  "Wood & Timber",
  "Adhesives & Sealants",
  "Tools & Equipment",
  "Sand & Aggregates",
  "Tiles & Flooring",
  "Safety Equipment",
];

export function ProductFormModal({
  product,
  onClose,
  onSuccess,
}: ProductFormModalProps) {
  const isEditing = !!product;
  const [formData, setFormData] = useState({
    sku: product?.sku || "",
    name: product?.name || "",
    barcode: product?.barcode || "",
    category: product?.category || "General",
    uom: (product?.uom as UnitOfMeasure) || "piece",
    allow_fractional_qty: product?.allow_fractional_qty || false,
    min_threshold: product?.min_threshold?.toString() || "0",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const payload = {
      sku: sanitizeTextInput(formData.sku),
      name: sanitizeTextInput(formData.name),
      barcode: formData.barcode ? sanitizeTextInput(formData.barcode) : null,
      category: formData.category,
      uom: formData.uom,
      allow_fractional_qty: formData.allow_fractional_qty,
      min_threshold: parseFloat(formData.min_threshold) || 0,
    };

    if (isEditing) {
      const { error: updateError } = await supabase
        .from("products")
        .update(payload)
        .eq("id", product.id);

      if (updateError) {
        setError(updateError.message);
        setLoading(false);
        return;
      }
      toast.success("Product updated successfully");
    } else {
      const { error: insertError } = await supabase
        .from("products")
        .insert(payload);

      if (insertError) {
        setError(insertError.message);
        setLoading(false);
        return;
      }
      toast.success("Product created successfully");
    }

    setLoading(false);
    onSuccess();
    onClose();
  };

  const updateField = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Product" : "Add New Product"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? `Editing ${product.name}`
              : "Create a new product in the catalog"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" id="product-form">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2.5 text-sm text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {/* Name */}
            <div className="col-span-2 space-y-2">
              <Label htmlFor="product-name">Product Name</Label>
              <Input
                id="product-name"
                value={formData.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="e.g., UltraTech PPC Cement 50kg"
                required
                className="bg-muted/30"
              />
            </div>

            {/* SKU */}
            <div className="space-y-2">
              <Label htmlFor="product-sku">SKU</Label>
              <Input
                id="product-sku"
                value={formData.sku}
                onChange={(e) => updateField("sku", e.target.value)}
                placeholder="e.g., CMT-PPC-50"
                required
                className="bg-muted/30 font-mono"
                disabled={isEditing}
              />
            </div>

            {/* Vendor Barcode */}
            <div className="space-y-2">
              <Label htmlFor="product-barcode">Vendor Barcode</Label>
              <Input
                id="product-barcode"
                value={formData.barcode}
                onChange={(e) => updateField("barcode", e.target.value)}
                placeholder="Optional"
                className="bg-muted/30 font-mono"
              />
            </div>

            {/* Category */}
            <div className="space-y-2">
              <Label htmlFor="product-category">Category</Label>
              <Select
                value={formData.category}
                onValueChange={(v) => v && updateField("category", v)}
              >
                <SelectTrigger id="product-category" className="bg-muted/30">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* UOM */}
            <div className="space-y-2">
              <Label htmlFor="product-uom">Unit of Measure</Label>
              <Select
                value={formData.uom}
                onValueChange={(v) =>
                  v && updateField("uom", v as UnitOfMeasure)
                }
              >
                <SelectTrigger id="product-uom" className="bg-muted/30">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(UOM_LABELS) as UnitOfMeasure[]).map((uom) => (
                    <SelectItem key={uom} value={uom}>
                      {UOM_LABELS[uom]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Min Threshold */}
            <div className="space-y-2">
              <Label htmlFor="product-threshold">Min Stock Threshold</Label>
              <Input
                id="product-threshold"
                type="number"
                step="1"
                min="0"
                value={formData.min_threshold}
                onChange={(e) => updateField("min_threshold", e.target.value)}
                className="bg-muted/30 font-mono"
              />
            </div>

            {/* Allow Fractional */}
            <div className="flex items-center gap-3 pt-6">
              <input
                id="product-fractional"
                type="checkbox"
                checked={formData.allow_fractional_qty}
                onChange={(e) =>
                  updateField("allow_fractional_qty", e.target.checked)
                }
                className="h-4 w-4 rounded border-border accent-emerald-500"
              />
              <Label htmlFor="product-fractional" className="text-sm cursor-pointer">
                Allow fractional qty
              </Label>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              id="product-cancel"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="gap-2 bg-gradient-to-r from-emerald-600 to-teal-600"
              id="product-submit"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isEditing ? "Updating..." : "Creating..."}
                </>
              ) : isEditing ? (
                "Update Product"
              ) : (
                "Create Product"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

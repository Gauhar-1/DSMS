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
import { recordStockMovementAction } from "@/app/picker/actions";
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
import { Textarea } from "@/components/ui/textarea";
import { Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import type {
  InventoryWithProduct,
  MovementType,
} from "@/lib/supabase/types";
import {
  REASON_CODES,
  MOVEMENT_TYPE_LABELS,
  INTEGER_ONLY_UOMS,
} from "@/lib/supabase/types";
import { sanitizeNumericInput } from "@/lib/sanitize";

interface StockAdjustmentModalProps {
  item: InventoryWithProduct;
  onClose: () => void;
  onSuccess: () => void;
}

export function StockAdjustmentModal({
  item,
  onClose,
  onSuccess,
}: StockAdjustmentModalProps) {
  const [movementType, setMovementType] = useState<MovementType>("AUDIT_ADJUSTMENT");
  const [quantity, setQuantity] = useState("");
  const [reasonCode, setReasonCode] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isIntegerOnly = INTEGER_ONLY_UOMS.includes(item.products.uom) && !item.products.allow_fractional_qty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!reasonCode) {
      setError("A reason code is required for all stock adjustments.");
      return;
    }

    const numQty = sanitizeNumericInput(quantity);
    if (numQty === null || numQty === 0) {
      setError("Please enter a valid, non-zero quantity.");
      return;
    }

    if (isIntegerOnly && numQty !== Math.floor(numQty)) {
      setError(`${item.products.uom} does not allow fractional quantities.`);
      return;
    }

    // Determine delta sign based on movement type
    let delta = Math.abs(numQty);
    if (
      movementType === "OUTWARD_PICK" ||
      movementType === "DAMAGE"
    ) {
      delta = -delta;
    }
    // For AUDIT_ADJUSTMENT, user specifies signed value
    if (movementType === "AUDIT_ADJUSTMENT") {
      // Keep as entered — positive or negative
      delta = numQty;
    }

    setLoading(true);

    const idempotencyKey = crypto.randomUUID();

    const result = await recordStockMovementAction({
      productId: item.product_id,
      delta,
      movementType: movementType,
      reasonCode: `${reasonCode}${notes ? ` — ${notes}` : ""}`,
      idempotencyKey,
    });

    setLoading(false);

    if (!result.success || !result.data) {
      setError(result.error || "An unexpected error occurred.");
      toast.error("Adjustment failed", { description: result.error });
      return;
    }

    if (result.data.duplicate) {
      toast.info("Duplicate request detected");
    } else {
      toast.success(result.data.message || "Stock adjusted successfully", {
        description: `New stock level: ${result.data.new_stock}`,
      });
    }

    onSuccess();
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Stock Adjustment</DialogTitle>
          <DialogDescription>
            {item.products.name} — Current stock:{" "}
            <span className="font-bold text-foreground">
              {item.current_stock}
            </span>{" "}
            {item.products.uom}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" id="adjustment-form">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2.5 text-sm text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Movement Type */}
          <div className="space-y-2">
            <Label htmlFor="movement-type">Movement Type</Label>
            <Select
              value={movementType}
              onValueChange={(v) => v && setMovementType(v as MovementType)}
            >
              <SelectTrigger id="movement-type" className="bg-muted/30">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(
                  Object.entries(MOVEMENT_TYPE_LABELS) as [
                    MovementType,
                    string,
                  ][]
                ).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Quantity */}
          <div className="space-y-2">
            <Label htmlFor="adjustment-qty">
              Quantity ({item.products.uom})
            </Label>
            <Input
              id="adjustment-qty"
              type="number"
              step={isIntegerOnly ? "1" : "0.001"}
              min={movementType === "AUDIT_ADJUSTMENT" ? undefined : "0.001"}
              placeholder={`Enter quantity in ${item.products.uom}`}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
              className="bg-muted/30 font-mono"
            />
            {movementType === "AUDIT_ADJUSTMENT" && (
              <p className="text-xs text-muted-foreground">
                Use positive for increase, negative for decrease
              </p>
            )}
          </div>

          {/* Reason Code (Mandatory) */}
          <div className="space-y-2">
            <Label htmlFor="reason-code">
              Reason Code <span className="text-red-400">*</span>
            </Label>
            <Select value={reasonCode} onValueChange={(v) => v && setReasonCode(v)}>
              <SelectTrigger id="reason-code" className="bg-muted/30">
                <SelectValue placeholder="Select a reason..." />
              </SelectTrigger>
              <SelectContent>
                {REASON_CODES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Additional Notes */}
          <div className="space-y-2">
            <Label htmlFor="adjustment-notes">Notes (Optional)</Label>
            <Textarea
              id="adjustment-notes"
              placeholder="Additional context..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="bg-muted/30 resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2 justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              id="adjustment-cancel"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="gap-2 bg-gradient-to-r from-emerald-600 to-teal-600"
              id="adjustment-submit"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                "Submit Adjustment"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useState } from "react";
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
import {
  ArrowUpCircle,
  ArrowDownCircle,
  AlertOctagon,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { feedbackSuccess, feedbackError } from "@/lib/audio-feedback";
import { useOnlineStatus } from "@/components/network-status";
import type {
  Product,
  MovementType,
  RecordStockMovementResult,
} from "@/lib/supabase/types";
import {
  DEFAULT_STORE_ID,
  REASON_CODES,
  INTEGER_ONLY_UOMS,
} from "@/lib/supabase/types";

interface ActionControlsProps {
  product: Product;
  onSuccess: () => void;
}

type ActionType = "INWARD" | "OUTWARD_PICK" | "DAMAGE";

const ACTION_CONFIG: Record<
  ActionType,
  {
    label: string;
    icon: React.ElementType;
    colorClass: string;
    bgClass: string;
    movementType: MovementType;
  }
> = {
  INWARD: {
    label: "+ Inward Stock",
    icon: ArrowUpCircle,
    colorClass: "text-emerald-400",
    bgClass:
      "bg-emerald-500/15 border-emerald-500/30 hover:bg-emerald-500/25 text-emerald-400",
    movementType: "INWARD",
  },
  OUTWARD_PICK: {
    label: "- Pick Order",
    icon: ArrowDownCircle,
    colorClass: "text-amber-400",
    bgClass:
      "bg-amber-500/15 border-amber-500/30 hover:bg-amber-500/25 text-amber-400",
    movementType: "OUTWARD_PICK",
  },
  DAMAGE: {
    label: "! Report Damaged",
    icon: AlertOctagon,
    colorClass: "text-red-400",
    bgClass:
      "bg-red-500/15 border-red-500/30 hover:bg-red-500/25 text-red-400",
    movementType: "DAMAGE",
  },
};

export function ActionControls({ product, onSuccess }: ActionControlsProps) {
  const [selectedAction, setSelectedAction] = useState<ActionType | null>(null);
  const [quantity, setQuantity] = useState("");
  const [reasonCode, setReasonCode] = useState("");
  const [referenceId, setReferenceId] = useState("");
  const [loading, setLoading] = useState(false);
  const isOnline = useOnlineStatus();
  const isIntegerOnly =
    INTEGER_ONLY_UOMS.includes(product.uom) && !product.allow_fractional_qty;

  const handleSubmit = async () => {
    if (!selectedAction) return;

    const numQty = parseFloat(quantity);
    if (isNaN(numQty) || numQty <= 0) {
      toast.error("Enter a valid positive quantity");
      feedbackError();
      return;
    }

    if (isIntegerOnly && numQty !== Math.floor(numQty)) {
      toast.error(`${product.uom} does not allow fractional quantities`);
      feedbackError();
      return;
    }

    if (!reasonCode) {
      toast.error("Please select a reason code");
      feedbackError();
      return;
    }

    const config = ACTION_CONFIG[selectedAction];
    const delta =
      config.movementType === "INWARD" ? numQty : -numQty;

    // Client-side idempotency key
    const idempotencyKey = crypto.randomUUID();

    setLoading(true);

    const result = await recordStockMovementAction({
      productId: product.id,
      delta,
      movementType: config.movementType,
      reasonCode,
      referenceId: referenceId || undefined,
      idempotencyKey,
    });

    setLoading(false);

    if (!result.success || !result.data) {
      toast.error("Operation failed", { description: result.error });
      feedbackError();
      return;
    }

    if (result.data.duplicate) {
      toast.info("Duplicate request detected — already processed");
    } else {
      toast.success(result.data.message || "Stock updated successfully", {
        description: `New stock: ${result.data.new_stock} ${product.uom}`,
      });
    }

    feedbackSuccess();

    // Reset form
    setSelectedAction(null);
    setQuantity("");
    setReasonCode("");
    setReferenceId("");
    onSuccess();
  };

  return (
    <div className="space-y-4">
      {/* Quick Action Buttons */}
      <div className="grid grid-cols-3 gap-2">
        {(Object.entries(ACTION_CONFIG) as [ActionType, (typeof ACTION_CONFIG)[ActionType]][]).map(
          ([key, config]) => {
            const Icon = config.icon;
            const isActive = selectedAction === key;
            return (
              <Button
                key={key}
                variant="outline"
                onClick={() =>
                  setSelectedAction(isActive ? null : key)
                }
                disabled={!isOnline || loading}
                className={`h-auto py-3 px-2 flex flex-col items-center gap-1.5 text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? config.bgClass + " ring-1 ring-current scale-[1.02]"
                    : "border-border/50 hover:border-border"
                }`}
                id={`action-${key.toLowerCase()}`}
              >
                <Icon className={`h-5 w-5 ${isActive ? "" : "text-muted-foreground"}`} />
                {config.label}
              </Button>
            );
          }
        )}
      </div>

      {/* Expanded Form */}
      {selectedAction && (
        <div className="rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-4 space-y-3 animate-in slide-in-from-top-2 duration-200">
          {/* Quantity */}
          <div className="space-y-1.5">
            <Label htmlFor="picker-qty" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Quantity ({product.uom})
            </Label>
            <Input
              id="picker-qty"
              type="number"
              step={isIntegerOnly ? "1" : "0.001"}
              min="0.001"
              placeholder={`Enter ${product.uom}...`}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="h-12 text-lg font-mono bg-muted/30 border-border/50 text-center"
              autoFocus
              inputMode={isIntegerOnly ? "numeric" : "decimal"}
            />
          </div>

          {/* Reason Code */}
          <div className="space-y-1.5">
            <Label htmlFor="picker-reason" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Reason Code
            </Label>
            <Select value={reasonCode} onValueChange={(v) => v && setReasonCode(v)}>
              <SelectTrigger id="picker-reason" className="h-10 bg-muted/30">
                <SelectValue placeholder="Select reason..." />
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

          {/* Reference ID (optional) */}
          <div className="space-y-1.5">
            <Label htmlFor="picker-ref" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              PO / Order ID (optional)
            </Label>
            <Input
              id="picker-ref"
              placeholder="e.g., PO-2024-0891"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              className="h-10 bg-muted/30 border-border/50 font-mono"
            />
          </div>

          {/* Submit */}
          <Button
            onClick={handleSubmit}
            disabled={loading || !isOnline}
            className={`w-full h-12 text-base font-bold transition-all duration-200 ${
              ACTION_CONFIG[selectedAction].bgClass
            }`}
            id="picker-submit"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                Confirm {ACTION_CONFIG[selectedAction].label}
              </>
            )}
          </Button>
        </div>
      )}

      {/* Offline Warning */}
      {!isOnline && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-400 text-center font-medium">
          ⚠ Offline — Actions are disabled
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Printer, Download } from "lucide-react";
import type { InventoryWithProduct } from "@/lib/supabase/types";

interface BarcodeLabelModalProps {
  item: InventoryWithProduct;
  onClose: () => void;
}

export function BarcodeLabelModal({ item, onClose }: BarcodeLabelModalProps) {
  const barcodeRef = useRef<SVGSVGElement>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [activeTab, setActiveTab] = useState("barcode");

  // Generate Barcode (Code128)
  useEffect(() => {
    if (barcodeRef.current) {
      import("jsbarcode").then((JsBarcode) => {
        JsBarcode.default(barcodeRef.current!, item.products.internal_barcode, {
          format: "CODE128",
          width: 2,
          height: 60,
          displayValue: true,
          fontSize: 14,
          background: "#ffffff",
          lineColor: "#000000",
          margin: 10,
          font: "monospace",
        });
      });
    }
  }, [item.products.internal_barcode]);

  // Generate QR Code
  useEffect(() => {
    if (qrCanvasRef.current) {
      import("qrcode").then((QRCode) => {
        const qrData = JSON.stringify({
          sku: item.products.sku,
          barcode: item.products.internal_barcode,
          name: item.products.name,
          bin: item.bin_location,
        });
        QRCode.toCanvas(qrCanvasRef.current!, qrData, {
          width: 200,
          margin: 2,
          color: { dark: "#000000", light: "#ffffff" },
        });
      });
    }
  }, [item, activeTab]);

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const labelContent =
      activeTab === "barcode"
        ? barcodeRef.current?.outerHTML || ""
        : `<img src="${qrCanvasRef.current?.toDataURL()}" />`;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Print Label — ${item.products.sku}</title>
        <style>
          body { font-family: monospace; text-align: center; padding: 20px; }
          .label { border: 2px dashed #ccc; padding: 16px; display: inline-block; }
          .product-name { font-size: 16px; font-weight: bold; margin-bottom: 8px; }
          .meta { font-size: 12px; color: #666; margin-top: 8px; }
          @media print { .label { border: none; } }
        </style>
      </head>
      <body>
        <div class="label">
          <div class="product-name">${item.products.name}</div>
          ${labelContent}
          <div class="meta">SKU: ${item.products.sku}</div>
          ${item.bin_location ? `<div class="meta">Bin: ${item.bin_location}</div>` : ""}
        </div>
        <script>window.onload = () => { window.print(); window.close(); }</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Generate Label</DialogTitle>
          <DialogDescription>
            {item.products.name} — {item.products.sku}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full">
            <TabsTrigger value="barcode" className="flex-1">
              Barcode
            </TabsTrigger>
            <TabsTrigger value="qrcode" className="flex-1">
              QR Code
            </TabsTrigger>
          </TabsList>

          <TabsContent
            value="barcode"
            className="flex flex-col items-center gap-4 py-4"
          >
            <div className="rounded-lg bg-white p-4">
              <svg ref={barcodeRef} />
            </div>
            <div className="text-center text-sm text-muted-foreground">
              <p className="font-mono">{item.products.internal_barcode}</p>
              {item.bin_location && (
                <p className="mt-1">Bin: {item.bin_location}</p>
              )}
            </div>
          </TabsContent>

          <TabsContent
            value="qrcode"
            className="flex flex-col items-center gap-4 py-4"
          >
            <div className="rounded-lg bg-white p-4">
              <canvas ref={qrCanvasRef} />
            </div>
            <div className="text-center text-sm text-muted-foreground">
              <p className="font-mono">{item.products.internal_barcode}</p>
              {item.bin_location && (
                <p className="mt-1">Bin: {item.bin_location}</p>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose} id="label-cancel">
            Cancel
          </Button>
          <Button
            onClick={handlePrint}
            className="gap-2 bg-gradient-to-r from-emerald-600 to-teal-600"
            id="label-print"
          >
            <Printer className="h-4 w-4" />
            Print Label
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Camera, CameraOff, ScanBarcode } from "lucide-react";

interface ScannerInputProps {
  onScan: (barcode: string) => void;
  disabled?: boolean;
}

export function ScannerInput({ onScan, disabled }: ScannerInputProps) {
  const [buffer, setBuffer] = useState("");
  const [showCamera, setShowCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);
  const lastKeyTime = useRef(0);

  // Hardware barcode scanner listener (keyboard events)
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (disabled) return;

      const now = Date.now();

      // If the key press came quickly after the last (< 50ms), it's likely from a scanner
      if (e.key === "Enter" && buffer.length >= 3) {
        onScan(buffer.trim());
        setBuffer("");
        return;
      }

      // Reset buffer if too much time has passed (typing vs scanning)
      if (now - lastKeyTime.current > 100) {
        setBuffer("");
      }

      lastKeyTime.current = now;

      // Only capture printable characters
      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        setBuffer((prev) => prev + e.key);
      }
    },
    [buffer, disabled, onScan]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Camera scanner toggle
  const toggleCamera = async () => {
    if (showCamera) {
      // Stop camera
      if (scannerRef.current) {
        try {
          await scannerRef.current.stop();
        } catch {
          // Ignore stop errors
        }
        scannerRef.current = null;
      }
      setShowCamera(false);
      setCameraError(null);
      return;
    }

    setShowCamera(true);
    setCameraError(null);

    // Delay to let the DOM render
    setTimeout(async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const scanner = new Html5Qrcode("camera-scanner-view");
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 150 },
          },
          (decodedText: string) => {
            onScan(decodedText);
            // Don't stop — allow continuous scanning
          },
          () => {
            // Ignore scan failures (no code found in frame)
          }
        );
      } catch (err) {
        setCameraError(
          err instanceof Error ? err.message : "Failed to start camera"
        );
        setShowCamera(false);
      }
    }, 100);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  return (
    <div className="space-y-3">
      {/* Scanner status bar */}
      <div className="flex items-center justify-between rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <ScanBarcode className="h-5 w-5 text-emerald-400" />
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <div>
            <p className="text-sm font-medium">Scanner Active</p>
            <p className="text-[10px] text-muted-foreground">
              {showCamera
                ? "Camera scanner running"
                : "Listening for hardware scanner input..."}
            </p>
          </div>
        </div>

        <Button
          variant={showCamera ? "destructive" : "outline"}
          size="sm"
          onClick={toggleCamera}
          disabled={disabled}
          className="gap-2"
          id="toggle-camera-scanner"
        >
          {showCamera ? (
            <>
              <CameraOff className="h-4 w-4" />
              Stop
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              Camera
            </>
          )}
        </Button>
      </div>

      {/* Camera view */}
      {showCamera && (
        <div className="rounded-xl overflow-hidden border border-border/50 bg-black/50">
          <div id="camera-scanner-view" ref={cameraRef} className="w-full" />
        </div>
      )}

      {/* Camera error */}
      {cameraError && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-400">
          Camera error: {cameraError}
        </div>
      )}
    </div>
  );
}

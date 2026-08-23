"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LayoutDashboard, Loader2, AlertCircle } from "lucide-react";
import { sanitizeTextInput } from "@/lib/sanitize";

import { login } from "./actions";

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/";
  const reason = searchParams.get("reason");

  useEffect(() => {
    if (reason === "setup_pending") {
      setError("Account setup is pending. Please wait for an administrator to assign your role.");
      setLoading(false);
    } else if (reason === "expired") {
      setError("Your session has expired. Please sign in again.");
      setLoading(false);
    } else if (reason === "account_disabled") {
      setError("Your account has been deactivated by the administrator. Contact your supervisor.");
      setLoading(false);
    }
  }, [reason]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await login(sanitizeTextInput(email), password);

    console.log("Result", result);


    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    if(result.success){
      setLoading(false);
      router.push(redirectTo);
    }    

    // Note: router.refresh() `is no longer strictly necessary because the server action calls revalidatePath("/", "layout"), 
    // but we can leave it or remove it. We'll leave it for immediate client-side application of the router cache flush if needed, though push usually handles it.
  };

  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-xl shadow-2xl shadow-emerald-500/5">
      <CardHeader className="text-center space-y-4 pb-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/30">
          <LayoutDashboard className="h-7 w-7 text-white" />
        </div>
        <div>
          <CardTitle className="text-2xl font-bold tracking-tight">
            DarkStore
          </CardTitle>
          <CardDescription className="text-muted-foreground mt-1">
            Construction Materials Inventory System
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <form onSubmit={handleLogin} className="space-y-4" id="login-form">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2.5 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="operator@darkstore.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="h-11 bg-muted/30 border-border/50 focus:border-emerald-500/50 focus:ring-emerald-500/20"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm font-medium">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="h-11 bg-muted/30 border-border/50 focus:border-emerald-500/50 focus:ring-emerald-500/20"
            />
          </div>

          <Button
            type="submit"
            className="w-full h-11 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold shadow-lg shadow-emerald-500/25 transition-all duration-200"
            disabled={loading}
            id="login-button"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Signing In...
              </>
            ) : (
              "Sign In"
            )}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-xs text-muted-foreground/60">
            Secure access for authorized warehouse personnel only.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

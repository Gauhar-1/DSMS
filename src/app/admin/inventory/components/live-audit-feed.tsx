"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUpCircle, ArrowDownCircle, AlertOctagon, RefreshCcw } from "lucide-react";
import type { MovementType, StockMovement, Product } from "@/lib/supabase/types";

interface MovementPayload extends StockMovement {
  products?: { name: string; uom: string };
  profiles?: { full_name: string };
}

interface ProfileCache {
  [key: string]: string;
}
interface ProductCache {
  [key: string]: { name: string; uom: string };
}

export function LiveAuditFeed() {
  const [movements, setMovements] = useState<MovementPayload[]>([]);
  const [profileCache, setProfileCache] = useState<ProfileCache>({});
  const [productCache, setProductCache] = useState<ProductCache>({});
  const [loading, setLoading] = useState(true);
  
  const supabase = createClient();
  const limit = 20;

  const fetchProfileName = async (userId: string) => {
    if (profileCache[userId]) return profileCache[userId];
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', userId)
        .single();
      
      const name = data?.full_name || 'Unknown User';
      setProfileCache(prev => ({ ...prev, [userId]: name }));
      return name;
    } catch (e) {
      // In case of recursion bug or other RLS errors
      setProfileCache(prev => ({ ...prev, [userId]: 'Unknown User' }));
      return 'Unknown User';
    }
  };

  const fetchProductName = async (productId: string) => {
    if (productCache[productId]) return productCache[productId];
    try {
      const { data } = await supabase
        .from('products')
        .select('name, uom')
        .eq('id', productId)
        .single();
        
      const p = data ? { name: data.name, uom: data.uom } : { name: 'Unknown', uom: 'units' };
      setProductCache(prev => ({ ...prev, [productId]: p }));
      return p;
    } catch (e) {
      return { name: 'Unknown', uom: 'units' };
    }
  };

  const fetchInitialFeed = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('stock_movements')
      .select('*, products(name, uom), profiles(full_name)')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (data) {
      setMovements(data as MovementPayload[]);
      
      // Update caches
      const newProfiles: ProfileCache = {};
      const newProducts: ProductCache = {};
      data.forEach(m => {
        if (m.profiles?.full_name) newProfiles[m.performed_by] = m.profiles.full_name;
        if (m.products) newProducts[m.product_id] = m.products as any;
      });
      setProfileCache(prev => ({ ...prev, ...newProfiles }));
      setProductCache(prev => ({ ...prev, ...newProducts }));
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchInitialFeed();
  }, [fetchInitialFeed]);

  useEffect(() => {
    const channel = supabase
      .channel('live-audit')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'stock_movements' },
        async (payload) => {
          const newMovement = payload.new as StockMovement;
          
          // Fetch missing relations
          const userName = await fetchProfileName(newMovement.performed_by);
          const prodData = await fetchProductName(newMovement.product_id);
          
          const fullMovement: MovementPayload = {
            ...newMovement,
            profiles: { full_name: userName },
            products: prodData
          };

          setMovements(prev => {
            const next = [fullMovement, ...prev];
            return next.slice(0, limit);
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, profileCache, productCache]);

  const getIcon = (type: MovementType) => {
    switch (type) {
      case 'INWARD': return <ArrowUpCircle className="h-4 w-4 text-emerald-500" />;
      case 'DAMAGE': return <AlertOctagon className="h-4 w-4 text-red-500" />;
      case 'OUTWARD_PICK': return <ArrowDownCircle className="h-4 w-4 text-amber-500" />;
      default: return <RefreshCcw className="h-4 w-4 text-blue-500" />;
    }
  };

  const getFormat = (m: MovementPayload) => {
    const name = m.profiles?.full_name || profileCache[m.performed_by] || 'Someone';
    const pName = m.products?.name || productCache[m.product_id]?.name || 'a product';
    const qty = Math.abs(m.quantity_delta);
    const uom = m.products?.uom || productCache[m.product_id]?.uom || 'units';

    switch (m.movement_type) {
      case 'INWARD': return <><span className="font-semibold text-emerald-400">{name}</span> added {qty} {uom} of <span className="font-semibold text-foreground">{pName}</span></>;
      case 'OUTWARD_PICK': return <><span className="font-semibold text-amber-400">{name}</span> picked {qty} {uom} of <span className="font-semibold text-foreground">{pName}</span></>;
      case 'DAMAGE': return <><span className="font-semibold text-red-400">{name}</span> reported {qty} {uom} damaged for <span className="font-semibold text-foreground">{pName}</span></>;
      default: return <><span className="font-semibold text-blue-400">{name}</span> adjusted {qty} {uom} of <span className="font-semibold text-foreground">{pName}</span></>;
    }
  };

  return (
    <Card className="h-full border-border/50 bg-card/50 backdrop-blur-sm flex flex-col">
      <CardHeader className="py-4 border-b border-border/50 flex-none">
        <CardTitle className="text-sm font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            Live Activity Feed
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto p-0">
        {loading ? (
           <div className="p-4 text-sm text-muted-foreground">Connecting...</div>
        ) : movements.length === 0 ? (
           <div className="p-4 text-sm text-muted-foreground">No recent activity</div>
        ) : (
          <div className="divide-y divide-border/30">
            {movements.map((m) => (
              <div key={m.id} className="p-4 text-sm flex gap-3 hover:bg-muted/30 transition-colors animate-in fade-in slide-in-from-top-1">
                <div className="mt-0.5 shrink-0">
                  {getIcon(m.movement_type)}
                </div>
                <div>
                  <p className="text-muted-foreground leading-relaxed">
                    {getFormat(m)}
                  </p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1">
                    {new Date(m.created_at).toLocaleTimeString()} {m.reason_code && `— ${m.reason_code}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

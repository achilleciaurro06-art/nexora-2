"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { refreshCrmAction } from "@/modules/crm/actions";

/** All'apertura, se la posta non è stata aggiornata di recente, la sincronizza e ricalcola le schede (una volta per apertura, senza cicli). */
export function AutoRefresh({ stale }: { stale: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!stale) return;
    let key = "nx-crm-auto";
    try { if (sessionStorage.getItem(key) && Date.now() - Number(sessionStorage.getItem(key)) < 120_000) return; sessionStorage.setItem(key, String(Date.now())); } catch { key = ""; }
    void refreshCrmAction().then(() => router.refresh()).catch(() => undefined);
  }, [stale, router]);
  return null;
}

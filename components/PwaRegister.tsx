"use client";

import { useEffect } from "react";

/** Registers the BENKYO Shimatsu PWA Service Worker cleanly when supported. */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Non-fatal in private browsing or localhost HTTP environments.
    });
  }, []);

  return null;
}

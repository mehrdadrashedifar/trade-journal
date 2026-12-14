"use client";

import { useEffect } from "react";

/**
 * Registers the service worker so the app can be installed / work offline.
 * No-op in environments without `navigator.serviceWorker` (e.g. SSR).
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .catch((err) => console.warn("Service worker registration failed:", err));
  }, []);

  return null;
}
"use client";

import { useEffect } from "react";

import { reportClientError } from "@/lib/monitoring";

export function ClientErrorMonitor() {
  useEffect(() => {
    function onError(event: ErrorEvent) {
      reportClientError(event.error ?? event.message, { source: "window-error" });
    }
    function onRejection(event: PromiseRejectionEvent) {
      reportClientError(event.reason, { source: "unhandled-rejection" });
    }

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}

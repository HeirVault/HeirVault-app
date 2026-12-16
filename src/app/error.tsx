"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { reportClientError } from "@/lib/monitoring";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    reportClientError(error, { source: "route", digest: error.digest });
  }, [error]);

  return (
    <div className="hv-container max-w-2xl space-y-6 py-20">
      <Alert tone="danger" title="Something went wrong">
        <p>
          This page could not be rendered. No transaction was submitted as a result of this error.
        </p>
        {error.digest && <p className="mt-2 font-mono text-xs">Reference: {error.digest}</p>}
      </Alert>
      <div className="flex gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" onClick={() => router.push("/")}>
          Back home
        </Button>
      </div>
    </div>
  );
}

export type ClientErrorSource = "route" | "window-error" | "unhandled-rejection";

export interface ClientErrorContext {
  source: ClientErrorSource;
  digest?: string;
}

export interface ClientErrorReport {
  source: ClientErrorSource;
  message: string;
  path: string;
  occurredAt: string;
  digest?: string;
}

const MAX_MESSAGE_LENGTH = 500;
const MAX_PATH_LENGTH = 200;
const MAX_REPORTS_PER_SESSION = 20;
const reportedSignatures = new Set<string>();

/**
 * Strip Stellar keys/addresses, transaction hashes and control characters from
 * error text before it leaves the browser for the same-origin log endpoint.
 */
export function sanitizeErrorMessage(input: string): string {
  return input
    .replace(/\b[SGC][A-Z2-7]{55}\b/g, "[redacted-key]")
    .replace(/\b[a-fA-F0-9]{64}\b/g, "[redacted-hash]")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH);
}

export function sanitizeClientPath(input: string): string {
  const pathOnly = (input.split(/[?#]/)[0] || "/").replace(/[\u0000-\u001f\u007f]/g, "");
  const bounded = pathOnly.slice(0, MAX_PATH_LENGTH);
  return bounded.startsWith("/") ? bounded : `/${bounded}`;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return sanitizeErrorMessage(`${error.name}: ${error.message}`);
  }
  if (typeof error === "string") return sanitizeErrorMessage(error);
  try {
    return sanitizeErrorMessage(JSON.stringify(error));
  } catch {
    return "Unknown client error";
  }
}

function sanitizeDigest(digest: string | undefined): string | undefined {
  if (!digest) return undefined;
  const trimmed = digest.trim();
  return /^[A-Za-z0-9_-]{1,100}$/.test(trimmed) ? trimmed : undefined;
}

export function buildClientErrorReport(
  error: unknown,
  context: ClientErrorContext,
  pathname: string,
): ClientErrorReport {
  const message = errorMessage(error) || "Unknown client error";
  const digest = sanitizeDigest(context.digest);
  return {
    source: context.source,
    message,
    path: sanitizeClientPath(pathname),
    occurredAt: new Date().toISOString(),
    ...(digest ? { digest } : {}),
  };
}

export function isClientErrorReportingEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_ERROR_REPORTING === "true";
}

/**
 * Send a sanitized client error to the same-origin logging endpoint. Disabled
 * unless `NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true`; never blocks the UI.
 */
export function reportClientError(error: unknown, context: ClientErrorContext): void {
  if (typeof window === "undefined" || !isClientErrorReportingEnabled()) return;

  const report = buildClientErrorReport(error, context, window.location.pathname);
  const signature = `${report.source}|${report.path}|${report.message}`;
  if (reportedSignatures.has(signature) || reportedSignatures.size >= MAX_REPORTS_PER_SESSION) {
    return;
  }
  reportedSignatures.add(signature);

  const body = JSON.stringify(report);
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const payload = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/client-errors", payload)) return;
    }
  } catch {
    // Fall through to fetch.
  }

  void fetch("/api/client-errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
    credentials: "same-origin",
  }).catch(() => {
    // Error reporting must never interrupt the user flow.
  });
}

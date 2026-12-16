export interface ContentSecurityPolicyOptions {
  nonce: string;
  isDev: boolean;
  connectUrls?: (string | undefined)[];
}

const NONCE_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export function normaliseConnectSource(url: string | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function buildContentSecurityPolicy({
  nonce,
  isDev,
  connectUrls = [],
}: ContentSecurityPolicyOptions): string {
  if (!NONCE_PATTERN.test(nonce)) {
    throw new Error("CSP nonce contains invalid characters.");
  }

  const connectSources = ["'self'"];
  for (const url of connectUrls) {
    const source = normaliseConnectSource(url);
    if (source && !connectSources.includes(source)) connectSources.push(source);
  }
  if (isDev) connectSources.push("ws:", "wss:");

  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSources.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "media-src 'self'",
    "worker-src 'self' blob:",
  ];
  if (!isDev) directives.push("upgrade-insecure-requests");

  return directives.join("; ");
}

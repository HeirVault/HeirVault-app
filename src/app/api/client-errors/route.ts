import { NextResponse } from "next/server";

import { sanitizeClientPath, sanitizeErrorMessage } from "@/lib/monitoring";

const MAX_BODY_BYTES = 4096;
const ALLOWED_SOURCES = new Set(["route", "window-error", "unhandled-rejection"]);

function isSameOriginPost(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameOriginPost(request)) {
    return new NextResponse(null, { status: 403 });
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("application/json")) {
    return new NextResponse(null, { status: 415 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 413 });
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return new NextResponse(null, { status: 400 });
  }

  const record = payload as Record<string, unknown>;
  const source = typeof record.source === "string" ? record.source : "";
  const message = typeof record.message === "string" ? record.message.trim() : "";
  const path = typeof record.path === "string" ? record.path.trim() : "";
  if (!ALLOWED_SOURCES.has(source) || !message || !path) {
    return new NextResponse(null, { status: 400 });
  }

  const digest =
    typeof record.digest === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(record.digest)
      ? record.digest
      : undefined;
  const occurredAtRaw = typeof record.occurredAt === "string" ? record.occurredAt : "";
  const occurredAt = Number.isNaN(Date.parse(occurredAtRaw))
    ? new Date().toISOString()
    : new Date(occurredAtRaw).toISOString();

  const entry = {
    source,
    message: sanitizeErrorMessage(message),
    path: sanitizeClientPath(path),
    occurredAt,
    ...(digest ? { digest } : {}),
  };
  console.error("[heirvault-client-error]", JSON.stringify(entry));

  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}

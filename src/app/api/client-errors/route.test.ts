import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

function makeRequest(body: string, overrides: Record<string, string> = {}) {
  return new Request("https://heirvault.example/api/client-errors", {
    method: "POST",
    headers: {
      origin: "https://heirvault.example",
      host: "heirvault.example",
      "content-type": "application/json",
      ...overrides,
    },
    body,
  });
}

const validBody = JSON.stringify({
  source: "route",
  message: "Error: failed for GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
  path: "/vault/7?x=1",
  occurredAt: new Date().toISOString(),
  digest: "abc123",
});

describe("POST /api/client-errors", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs a sanitized entry and returns 204", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(makeRequest(validBody));

    expect(response.status).toBe(204);
    expect(log).toHaveBeenCalledTimes(1);
    const [prefix, payload] = log.mock.calls[0] as [string, string];
    expect(prefix).toBe("[heirvault-client-error]");
    const logged = JSON.parse(payload) as Record<string, string>;
    expect(logged.path).toBe("/vault/7");
    expect(logged.message).not.toContain("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF");
    expect(logged.message).toContain("[redacted-key]");
    expect(logged.digest).toBe("abc123");
  });

  it("rejects cross-origin, wrong content type and oversized bodies", async () => {
    expect((await POST(makeRequest(validBody, { origin: "https://evil.example" }))).status).toBe(403);
    expect((await POST(makeRequest(validBody, { origin: "" }))).status).toBe(403);
    expect((await POST(makeRequest(validBody, { "content-type": "text/plain" }))).status).toBe(415);
    expect((await POST(makeRequest("x".repeat(5000)))).status).toBe(413);
  });

  it("rejects malformed payloads", async () => {
    expect((await POST(makeRequest("not json"))).status).toBe(400);
    expect((await POST(makeRequest(JSON.stringify({ source: "other", message: "x", path: "/" })))).status).toBe(400);
    expect((await POST(makeRequest(JSON.stringify({ source: "route", message: "", path: "/" })))).status).toBe(400);
  });
});

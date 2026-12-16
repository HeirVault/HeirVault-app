import { describe, expect, it } from "vitest";

import { buildContentSecurityPolicy, normaliseConnectSource } from "./csp";

const VALID_NONCE = "dGVzdC1ub25jZS12YWx1ZQ==";

describe("normaliseConnectSource", () => {
  it("keeps only http(s) origins", () => {
    expect(normaliseConnectSource("https://soroban-testnet.stellar.org/rpc?x=1")).toBe(
      "https://soroban-testnet.stellar.org",
    );
    expect(normaliseConnectSource("http://localhost:8000/soroban/rpc")).toBe("http://localhost:8000");
    expect(normaliseConnectSource("javascript:alert(1)")).toBeNull();
    expect(normaliseConnectSource("data:text/html,test")).toBeNull();
    expect(normaliseConnectSource("not a url")).toBeNull();
    expect(normaliseConnectSource("")).toBeNull();
  });
});

describe("buildContentSecurityPolicy", () => {
  it("builds a production policy with nonce and configured RPC origins", () => {
    const policy = buildContentSecurityPolicy({
      nonce: VALID_NONCE,
      isDev: false,
      connectUrls: [
        "https://soroban-testnet.stellar.org/rpc",
        "https://horizon-testnet.stellar.org",
        "https://soroban-testnet.stellar.org/other",
      ],
    });

    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain(
      `script-src 'self' 'nonce-${VALID_NONCE}' 'strict-dynamic'`,
    );
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).toContain(
      "connect-src 'self' https://soroban-testnet.stellar.org https://horizon-testnet.stellar.org",
    );
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  it("allows dev websockets and eval only in development", () => {
    const policy = buildContentSecurityPolicy({
      nonce: VALID_NONCE,
      isDev: true,
      connectUrls: ["https://soroban-testnet.stellar.org"],
    });

    expect(policy).toContain("'unsafe-eval'");
    expect(policy).toContain("ws: wss:");
    expect(policy).not.toContain("upgrade-insecure-requests");
  });

  it("rejects malformed nonces", () => {
    expect(() =>
      buildContentSecurityPolicy({ nonce: "bad'; script-src *", isDev: false }),
    ).toThrow("CSP nonce contains invalid characters.");
  });
});

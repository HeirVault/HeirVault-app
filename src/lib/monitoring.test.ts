import { describe, expect, it } from "vitest";

import {
  buildClientErrorReport,
  sanitizeClientPath,
  sanitizeErrorMessage,
} from "./monitoring";

const ADDRESS = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const CONTRACT = "CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS";
const TX_HASH = "a".repeat(64);

describe("sanitizeErrorMessage", () => {
  it("redacts Stellar keys, contract ids and transaction hashes", () => {
    const sanitized = sanitizeErrorMessage(
      `Failed for ${ADDRESS} on ${CONTRACT} tx ${TX_HASH} with secret SAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`,
    );

    expect(sanitized).not.toContain(ADDRESS);
    expect(sanitized).not.toContain(CONTRACT);
    expect(sanitized).not.toContain(TX_HASH);
    expect(sanitized).not.toContain("SAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
    expect(sanitized).toContain("[redacted-key]");
    expect(sanitized).toContain("[redacted-hash]");
  });

  it("strips control characters and bounds the message length", () => {
    const sanitized = sanitizeErrorMessage(`line one\nline two\u0000 ${"x".repeat(800)}`);
    expect(sanitized).toBe(`line one line two ${"x".repeat(800)}`.slice(0, 500));
    expect(sanitizeErrorMessage("normal error")).toBe("normal error");
  });
});

describe("sanitizeClientPath", () => {
  it("removes query strings, fragments and control characters", () => {
    expect(sanitizeClientPath("/vault/13?secret=abc#frag")).toBe("/vault/13");
    expect(sanitizeClientPath("relative\u0000path")).toBe("/relativepath");
    expect(sanitizeClientPath(`/${"a".repeat(300)}`)).toHaveLength(200);
  });
});

describe("buildClientErrorReport", () => {
  it("builds a sanitized report and validates the digest", () => {
    const error = new Error(`Failed for ${ADDRESS}`);
    const report = buildClientErrorReport(error, { source: "route", digest: "abc123" }, "/vault/7?x=1");

    expect(report.source).toBe("route");
    expect(report.path).toBe("/vault/7");
    expect(report.message).toBe("Error: Failed for [redacted-key]");
    expect(report.digest).toBe("abc123");
    expect(Number.isNaN(Date.parse(report.occurredAt))).toBe(false);

    const invalidDigest = buildClientErrorReport(error, { source: "route", digest: "bad digest!" }, "/");
    expect(invalidDigest.digest).toBeUndefined();
  });
});

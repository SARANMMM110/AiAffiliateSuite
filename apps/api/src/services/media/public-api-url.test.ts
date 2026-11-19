import { describe, expect, it } from "vitest";
import {
  assertCreatomateApiUrl,
  describeApiUrlReachability,
} from "./public-api-url.js";

describe("public API URL reachability", () => {
  it("accepts public HTTPS hosts", () => {
    expect(describeApiUrlReachability("https://api.staging.example.com").ok).toBe(
      true,
    );
  });

  it("rejects http, localhost, and private ranges", () => {
    expect(describeApiUrlReachability("http://example.com").ok).toBe(false);
    expect(describeApiUrlReachability("https://localhost").ok).toBe(false);
    expect(describeApiUrlReachability("https://10.0.0.8").ok).toBe(false);
    expect(describeApiUrlReachability("https://192.168.1.10").ok).toBe(false);
  });

  it("assertCreatomateApiUrl throws actionable guidance", () => {
    expect(() => assertCreatomateApiUrl("http://127.0.0.1:4000")).toThrow(
      /HTTPS|reachable|API_URL/i,
    );
  });
});
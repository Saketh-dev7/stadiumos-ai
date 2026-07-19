import { describe, expect, it, vi, afterEach } from "vitest";
import { generateRequestId } from "../../../../../src/app/api/_lib/requestId";

describe("generateRequestId", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a non-empty string", () => {
    const id = generateRequestId();
    expect(typeof id).toBe("string");
    expect(id.length).toBeGreaterThan(0);
  });

  it("returns distinct values across calls", () => {
    const ids = new Set(Array.from({ length: 20 }, () => generateRequestId()));
    expect(ids.size).toBe(20);
  });

  it("uses crypto.randomUUID when available", () => {
    vi.stubGlobal("crypto", { randomUUID: () => "fixed-uuid-value" });
    expect(generateRequestId()).toBe("fixed-uuid-value");
  });

  it("falls back to getRandomValues when randomUUID is unavailable", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (bytes: Uint8Array) => {
        bytes.fill(1);
        return bytes;
      },
    });
    const id = generateRequestId();
    expect(id).toMatch(/^req-(01){16}$/);
  });

  it("falls back to a zero-filled id when no crypto API exists at all", () => {
    vi.stubGlobal("crypto", undefined);
    const id = generateRequestId();
    expect(id).toBe(`req-${"00".repeat(16)}`);
  });
});

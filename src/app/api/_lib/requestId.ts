/**
 * Request ID generation (Milestone 1, Part A)
 * ==============================================
 *
 * Every API response (success or error) carries a `requestId` so a
 * single client-reported issue can be correlated with server logs.
 * Generated once per request in `withApiHandler`, before any
 * validation or business logic runs.
 */

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Prefer the platform's cryptographically strong UUID generator. Falls
 * back to `crypto.getRandomValues` if only that is available, and to a
 * fixed placeholder (never wall-clock time or `Math.random()`) if no
 * crypto API exists at all. Never throws. */
export function generateRequestId(): string {
  const globalCrypto = (globalThis as { crypto?: Crypto }).crypto;

  if (globalCrypto && typeof globalCrypto.randomUUID === "function") {
    return globalCrypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (globalCrypto && typeof globalCrypto.getRandomValues === "function") {
    globalCrypto.getRandomValues(bytes);
  }
  return `req-${bytesToHex(bytes)}`;
}

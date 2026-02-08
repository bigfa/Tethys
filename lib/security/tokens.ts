import { createHash, randomBytes, timingSafeEqual as cryptoTimingSafeEqual } from "node:crypto";

export function hashValue(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

export function safeEquals(a: string, b: string): boolean {
  const aBytes = Buffer.from(a);
  const bBytes = Buffer.from(b);

  if (aBytes.length !== bBytes.length) {
    return false;
  }

  return cryptoTimingSafeEqual(aBytes, bBytes);
}

export function generateInviteCode(): string {
  const raw = randomBytes(6).toString("base64url").toUpperCase();
  return `INV-${raw}`;
}

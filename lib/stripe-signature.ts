import { createHmac, timingSafeEqual } from "crypto";

/** Stripe may send several v1 signatures while webhook secrets are being rotated. */
export function signatureValid(raw: string, header: string, secret: string): boolean {
  const parts = header.split(",").map((part) => part.trim().split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  if (!timestamp || !/^\d+$/.test(timestamp)) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest();
  return parts.some(([key, value]) => {
    if (key !== "v1" || !value || !/^[0-9a-f]{64}$/i.test(value)) return false;
    const signature = Buffer.from(value, "hex");
    return signature.length === expected.length && timingSafeEqual(expected, signature);
  });
}

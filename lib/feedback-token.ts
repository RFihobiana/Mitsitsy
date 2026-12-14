import { createHmac, timingSafeEqual } from "node:crypto";
import { requireEnv } from "./env";

const sign = (ts: number) =>
  createHmac("sha256", requireEnv("FEEDBACK_SECRET"))
    .update(String(ts))
    .digest("hex");

export function createToken(): string {
  const ts = Date.now();
  return `${ts}.${sign(ts)}`;
}

/** Age of a valid token in milliseconds, or null if it is missing, forged or malformed. */
export function tokenAge(token: unknown): number | null {
  if (typeof token !== "string") return null;
  const [tsText, sig] = token.split(".");
  const ts = Number(tsText);
  if (!Number.isInteger(ts) || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(ts));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return Date.now() - ts;
}

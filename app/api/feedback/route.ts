import { Resend } from "resend";
import { requireEnv } from "../../../lib/env";

const CATEGORIES = ["idea", "problem", "compliment", "other"] as const;
const LANGS = ["en", "fr", "mg"];
const MIN_MESSAGE = 10;
const MAX_MESSAGE = 2000;

// Best-effort limit: 3 messages per 10 minutes per visitor, per server instance.
const hits = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 3) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear(); // keep memory bounded
  return false;
}

const reply = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status });

export async function POST(req: Request) {
  // Same-site requests only.
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.get("host"))
        return reply(403, { ok: false });
    } catch {
      return reply(403, { ok: false });
    }
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (tooMany(ip)) return reply(429, { ok: false, error: "rate" });

  let data: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 10_000) return reply(413, { ok: false });
    data = JSON.parse(raw);
  } catch {
    return reply(400, { ok: false });
  }

  // Honeypot: real people never fill this hidden field. Pretend success.
  if (typeof data.website === "string" && data.website.trim() !== "")
    return reply(200, { ok: true });

  const message = typeof data.message === "string" ? data.message.trim() : "";
  if (message.length < MIN_MESSAGE || message.length > MAX_MESSAGE)
    return reply(400, { ok: false, error: "message" });

  const category = CATEGORIES.find((c) => c === data.category) ?? "other";
  const lang = LANGS.includes(String(data.lang))
    ? String(data.lang)
    : "unknown";

  let contact = "";
  if (typeof data.email === "string" && data.email.trim() !== "") {
    const e = data.email.trim();
    if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      return reply(400, { ok: false, error: "email" });
    contact = e;
  }

  try {
    const resend = new Resend(requireEnv("RESEND_API_KEY"));
    const { error } = await resend.emails.send({
      from: process.env.FEEDBACK_FROM || "Mitsitsy <onboarding@resend.dev>",
      to: [requireEnv("FEEDBACK_TO_EMAIL")],
      replyTo: contact || undefined,
      subject: `Mitsitsy feedback: ${category}`,
      text: `${message}\n\n---\nCategory: ${category}\nLanguage: ${lang}\nContact: ${contact || "not given"}`,
    });
    if (error) throw new Error(error.message);
    return reply(200, { ok: true });
  } catch (e) {
    // Log the reason only, never the user's message.
    console.error(
      "feedback send failed:",
      e instanceof Error ? e.message : "unknown",
    );
    return reply(500, { ok: false, error: "send" });
  }
}

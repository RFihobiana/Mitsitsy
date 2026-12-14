import { createHash } from "node:crypto";
import { Resend } from "resend";
import { requireEnv } from "../../../lib/env";
import {
  MAX_TOTAL,
  MAX_USER_TEXT,
  MIN_USER_TEXT,
  splitMessage,
} from "../../../lib/feedback";
import { tokenAge } from "../../../lib/feedback-token";
import { spamReason } from "../../../lib/spam";

const CATEGORIES = ["idea", "problem", "compliment", "other"] as const;
const LANGS = ["en", "fr", "mg"];

const MIN_FILL_MS = 3_000; // faster than this is a script, not a person
const MAX_FILL_MS = 6 * 3_600_000;
const PER_IP_10_MIN = 5;
const PER_IP_DAY = 10;
const GLOBAL_PER_DAY = 60; // keeps spare room under Resend's 100 emails per day
const DAY = 24 * 3_600_000;

// In-memory and per server instance: best effort. The Vercel Firewall rule is the shared layer.
const visits = new Map<string, number[]>();
const usedTokens = new Set<string>();
const seenMessages = new Map<string, number>();
let globalDay = { key: "", count: 0 };

function ipLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (visits.get(ip) ?? []).filter((t) => now - t < DAY);
  const lastTen = recent.filter((t) => now - t < 10 * 60_000).length;
  if (lastTen >= PER_IP_10_MIN || recent.length >= PER_IP_DAY) {
    visits.set(ip, recent);
    return true;
  }
  recent.push(now);
  visits.set(ip, recent);
  if (visits.size > 5000) visits.clear();
  return false;
}

function globalAllowed(): boolean {
  const key = new Date().toISOString().slice(0, 10);
  if (globalDay.key !== key) globalDay = { key, count: 0 };
  if (globalDay.count >= GLOBAL_PER_DAY) return false;
  globalDay.count += 1;
  return true;
}

function isDuplicate(text: string): boolean {
  const now = Date.now();
  const hash = createHash("sha256")
    .update(text.toLowerCase().replace(/\s+/g, " "))
    .digest("hex");
  const last = seenMessages.get(hash);
  if (last && now - last < DAY) return true;
  seenMessages.set(hash, now);
  if (seenMessages.size > 2000) seenMessages.clear();
  return false;
}

const clean = (v: string | null, max: number) =>
  (v ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, max)
    .trim() || "unknown";
const reply = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status });
// Spam gets the same answer as a real message, so bots learn nothing. The reason is only logged.
const dropped = (reason: string) => {
  console.warn("feedback dropped:", reason);
  return reply(200, { ok: true });
};

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.get("host"))
        return reply(403, { ok: false });
    } catch {
      return reply(403, { ok: false });
    }
  }

  const ip = clean(
    req.headers.get("x-forwarded-for")?.split(",")[0] ?? null,
    64,
  );
  if (ipLimited(ip)) return reply(429, { ok: false, error: "rate" });

  let data: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 12_000) return reply(413, { ok: false });
    data = JSON.parse(raw);
  } catch {
    return reply(400, { ok: false });
  }

  if (typeof data.website === "string" && data.website.trim() !== "")
    return dropped("honeypot");

  const message = typeof data.message === "string" ? data.message : "";
  const { user } = splitMessage(message);
  if (
    message.length > MAX_TOTAL ||
    user.length < MIN_USER_TEXT ||
    user.length > MAX_USER_TEXT
  ) {
    return reply(400, { ok: false, error: "message" });
  }

  let contact = "";
  if (typeof data.email === "string" && data.email.trim() !== "") {
    const e = data.email.trim();
    if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      return reply(400, { ok: false, error: "email" });
    contact = e;
  }

  // The form token proves the page was opened, and for long enough, before sending.
  const age = tokenAge(data.token);
  const tokenText = String(data.token);
  if (age === null || age > MAX_FILL_MS || usedTokens.has(tokenText))
    return reply(400, { ok: false, error: "token" });
  usedTokens.add(tokenText);
  if (usedTokens.size > 2000) usedTokens.clear();
  if (age < MIN_FILL_MS) return dropped("too-fast");

  const reason = spamReason(user);
  if (reason) return dropped(reason);
  if (isDuplicate(user)) return dropped("duplicate");
  if (!globalAllowed()) return reply(429, { ok: false, error: "rate" });

  const category = CATEGORIES.find((c) => c === data.category) ?? "other";
  const lang = LANGS.includes(String(data.lang))
    ? String(data.lang)
    : "unknown";
  const country = /^[A-Za-z]{2}$/.test(
    req.headers.get("x-vercel-ip-country") ?? "",
  )
    ? req.headers.get("x-vercel-ip-country")
    : "unknown";

  const text = [
    message.trim(),
    "",
    "---",
    `Category: ${category}`,
    `App language: ${lang}`,
    `Contact: ${contact || "not given"}`,
    "",
    "Server-side, added automatically:",
    `IP: ${ip}`,
    `Country: ${country}`,
    `User agent: ${clean(req.headers.get("user-agent"), 300)}`,
    `Form open time: ${Math.round(age / 1000)}s`,
  ].join("\n");

  try {
    const resend = new Resend(requireEnv("RESEND_API_KEY"));
    const { error } = await resend.emails.send({
      from: process.env.FEEDBACK_FROM || "Mitsitsy <onboarding@resend.dev>",
      to: [requireEnv("FEEDBACK_TO_EMAIL")],
      replyTo: contact || undefined,
      subject: `Mitsitsy feedback: ${category}`,
      text,
    });
    if (error) throw new Error(error.message);
    return reply(200, { ok: true });
  } catch (e) {
    console.error(
      "feedback send failed:",
      e instanceof Error ? e.message : "unknown",
    );
    return reply(500, { ok: false, error: "send" });
  }
}

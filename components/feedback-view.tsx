"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n, type Key } from "@/lib/i18n";

const CATEGORIES = [
  { id: "idea", label: "fbIdea" },
  { id: "problem", label: "fbProblem" },
  { id: "compliment", label: "fbCompliment" },
  { id: "other", label: "fbOther" },
] as const;

const MAX = 2000;
const MIN = 10;
const fieldClass =
  "w-full rounded-md border border-input bg-card px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function FeedbackView() {
  const { t, lang } = useI18n();
  const [category, setCategory] = useState<string>("idea");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot, must stay empty
  const [phase, setPhase] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<Key | "">("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (message.trim().length < MIN) return setError("fbTooShort");
    if (!navigator.onLine) return setError("fbOffline");

    setPhase("sending");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, message, email, website, lang }),
      });
      if (res.ok) {
        setMessage("");
        setEmail("");
        setPhase("sent");
        return;
      }
      setError(res.status === 429 ? "fbTooMany" : "fbError");
    } catch {
      setError("fbOffline");
    }
    setPhase("idle");
  };

  return (
    <section className="mx-auto max-w-xl py-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        {t("fbTitle")}
      </h1>
      <p className="mb-6 mt-3 text-muted-foreground">{t("fbIntro")}</p>

      <Card>
        <CardContent className="pt-5">
          {phase === "sent" ? (
            <div className="grid animate-pop gap-3">
              <p className="text-lg font-semibold">{t("fbSent")}</p>
              <p className="text-sm text-muted-foreground">{t("fbSentText")}</p>
              <Button
                variant="outline"
                className="w-fit"
                onClick={() => setPhase("idle")}
              >
                {t("fbAnother")}
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="fb-category">{t("fbType")}</Label>
                <select
                  id="fb-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`${fieldClass} h-10`}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {t(c.label)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="fb-message">{t("fbMessage")}</Label>
                <textarea
                  id="fb-message"
                  required
                  rows={6}
                  maxLength={MAX}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t("fbMessagePlaceholder")}
                  className={`${fieldClass} min-h-32 py-2`}
                />
                <p className="text-right text-xs text-muted-foreground">
                  {message.length} / {MAX}
                </p>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="fb-email">{t("fbEmail")}</Label>
                <Input
                  id="fb-email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {t("fbEmailHint")}
                </p>
              </div>

              {/* Honeypot: hidden from people, tempting for bots */}
              <div aria-hidden="true" className="absolute left-[-9999px]">
                <label>
                  Website
                  <input
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </label>
              </div>

              <p className="rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
                {t("fbPrivacy")}
              </p>

              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {t(error)}
                </p>
              )}
              <Button
                type="submit"
                disabled={phase === "sending"}
                className="w-fit"
              >
                <Send className="h-4 w-4" />{" "}
                {phase === "sending" ? t("fbSending") : t("fbSend")}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-12 flex flex-col items-center gap-2 text-center text-xs text-muted-foreground">
      <Link
        href="/feedback"
        className="text-primary underline-offset-4 hover:underline"
      >
        {t("feedbackLink")}
      </Link>
      <span>{t("footer")}</span>
    </footer>
  );
}

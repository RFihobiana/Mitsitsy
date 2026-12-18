"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { siteConfig } from "@/lib/site";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-12 flex flex-col items-center gap-2 text-center text-xs text-muted-foreground">
      <Link
        href="/feedback"
        data-tour="feedback"
        className="text-primary underline-offset-4 hover:underline"
      >
        {t("feedbackLink")}
      </Link>
      <span>{t("footer")}</span>
      <span>
        {t("madeBy")}{" "}
        <a
          href={siteConfig.author.url}
          target="_blank"
          rel="me author noopener noreferrer"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          {siteConfig.author.name}
        </a>
      </span>
    </footer>
  );
}

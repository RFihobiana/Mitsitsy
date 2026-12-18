"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useInstall } from "@/lib/install";

export function InstallButton({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const { mode, install } = useInstall();
  const [open, setOpen] = useState(false);

  if (mode === "hidden") return null;

  return (
    <div className="relative" data-tour="install">
      <Button
        variant="outline"
        size={compact ? "icon" : "default"}
        onClick={() =>
          mode === "prompt" ? void install() : setOpen((o) => !o)
        }
        aria-label={t("installApp")}
        aria-expanded={mode === "ios" ? open : undefined}
      >
        <Download className="h-4 w-4" />
        {!compact && t("installApp")}
      </Button>
      {mode === "ios" && open && (
        <div
          role="dialog"
          className="absolute right-0 top-full z-40 mt-2 w-72 animate-pop rounded-lg border bg-card p-4 text-sm shadow-xl"
        >
          <p className="font-medium">{t("installIosTitle")}</p>
          <p className="mt-1 leading-relaxed text-muted-foreground">
            {t("installIosSteps")}
          </p>
        </div>
      )}
    </div>
  );
}

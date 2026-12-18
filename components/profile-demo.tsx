"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { ProfileFields } from "@/components/profile-fields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n";

/** Practice only: the name and photo live in memory and are discarded. */
export function ProfileDemo({
  name,
  onName,
}: {
  name: string;
  onName: (name: string) => void;
}) {
  const { t } = useI18n();
  const [avatar, setAvatar] = useState<string | undefined>();

  return (
    <Card data-tour="profile">
      <CardHeader>
        <CardTitle>{t("profileDemoTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ProfileFields
          name={name}
          avatar={avatar}
          onName={onName}
          onAvatar={setAvatar}
        />
        <div className="rounded-lg border bg-muted/40 p-4 text-center">
          <p className="mb-3 text-xs text-muted-foreground">
            {t("profileDemoPreview")}
          </p>
          <div className="flex flex-col items-center gap-2">
            <Avatar profile={{ name: name || "?", avatar }} size={56} />
            <p className="font-medium">{name || "…"}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

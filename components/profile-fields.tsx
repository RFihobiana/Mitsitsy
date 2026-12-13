"use client";

import { useState, type ChangeEvent } from "react";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fileToAvatar } from "@/lib/avatar";
import { useI18n } from "@/lib/i18n";
import { MAX_NAME_LENGTH } from "@/lib/vault";

interface Props {
  name: string;
  avatar?: string;
  onName: (name: string) => void;
  onAvatar: (avatar: string | undefined) => void;
}

export function ProfileFields({ name, avatar, onName, onAvatar }: Props) {
  const { t } = useI18n();
  const [error, setError] = useState("");

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      onAvatar(await fileToAvatar(file));
    } catch {
      setError(t("photoError"));
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-4">
        <Avatar profile={{ name, avatar }} size={72} />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="relative cursor-pointer"
          >
            <Camera className="h-4 w-4" />{" "}
            {avatar ? t("photoChange") : t("photoAdd")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={onFile}
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label={avatar ? t("photoChange") : t("photoAdd")}
            />
          </Button>
          {avatar && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onAvatar(undefined)}
            >
              {t("photoRemove")}
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="profile-name">{t("profileName")}</Label>
        <Input
          id="profile-name"
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          value={name}
          onChange={(e) => onName(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {t("profileVisibleNote")}
        </p>
      </div>
    </div>
  );
}

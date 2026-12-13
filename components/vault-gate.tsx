"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Lock, Plus } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ProfileFields } from "@/components/profile-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useI18n } from "@/lib/i18n";
import { MAX_PROFILES, MIN_PASSPHRASE_LENGTH, useVault } from "@/lib/vault";

export function VaultGate({ children }: { children: ReactNode }) {
  const { status } = useVault();
  const { t } = useI18n();
  if (status === "unlocked") return <>{children}</>;
  if (status === "loading") return null;
  if (status === "unsupported") {
    return (
      <p className="rounded-md border border-destructive/40 p-4 text-sm text-destructive">
        {t("errUnsupported")}
      </p>
    );
  }
  if (status === "choose") return <ProfilePicker />;
  if (status === "setup") return <CreateProfile />;
  return <LockScreen />;
}

const TutorialLink = () => {
  const { t } = useI18n();
  return (
    <Link
      href="/tutorial"
      className="text-center text-sm text-primary underline-offset-4 hover:underline"
    >
      {t("tutorialWatch")}
    </Link>
  );
};

function ProfilePicker() {
  const { t } = useI18n();
  const { profiles, selectProfile, startCreate } = useVault();
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>{t("pickTitle")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("pickText")}</p>
      </CardHeader>
      <CardContent className="grid gap-2">
        {profiles.map((p) => (
          <button
            key={p.id}
            onClick={() => selectProfile(p.id)}
            className="flex items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Avatar profile={p} size={44} />
            <span className="font-medium">{p.name}</span>
            <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" />
          </button>
        ))}
        {profiles.length < MAX_PROFILES && (
          <Button variant="outline" onClick={startCreate} className="mt-1">
            <Plus className="h-4 w-4" /> {t("profileAdd")}
          </Button>
        )}
        <div className="mt-2">
          <TutorialLink />
        </div>
      </CardContent>
    </Card>
  );
}

function CreateProfile() {
  const { t } = useI18n();
  const { profiles, createProfile, cancelCreate } = useVault();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | undefined>();
  const [pass, setPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const first = profiles.length === 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (pass.length < MIN_PASSPHRASE_LENGTH) return setError(t("errTooShort"));
    if (pass !== confirm) return setError(t("errMismatch"));
    setBusy(true);
    const ok = await createProfile(name, avatar, pass);
    if (!ok) {
      setBusy(false);
      setError(t("errCreateFailed"));
    }
  };

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" />
          {first ? t("lockSetupTitle") : t("profileNewTitle")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">{t("lockSetupText")}</p>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4">
          <ProfileFields
            name={name}
            avatar={avatar}
            onName={setName}
            onAvatar={setAvatar}
          />
          <div className="grid gap-1.5">
            <Label htmlFor="pass">{t("passphrase")}</Label>
            <PasswordInput
              id="pass"
              autoComplete="new-password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="confirm">{t("passphraseConfirm")}</Label>
            <PasswordInput
              id="confirm"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {t("passphraseHint")}
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? "…" : t("setupButton")}
          </Button>
          {!first && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={cancelCreate}
            >
              <ChevronLeft className="h-4 w-4" /> {t("backButton")}
            </Button>
          )}
          <TutorialLink />
        </form>
      </CardContent>
    </Card>
  );
}

function LockScreen() {
  const { t } = useI18n();
  const {
    activeProfile,
    unlock,
    switchProfile,
    deleteProfile,
    waitUntil: until,
  } = useVault();
  const [pass, setPass] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Tick while a wait is running, and stop by itself when it ends.
  useEffect(() => {
    setNow(Date.now());
    if (until <= Date.now()) return;
    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= until) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [until]);

  if (!activeProfile) return null;

  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  const message = remaining > 0 ? t("errWait", { n: remaining }) : error;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (remaining > 0) return;
    setError("");
    setBusy(true);
    const result = await unlock(pass);
    setBusy(false);
    if (!result.ok) setError(t("errWrong"));
  };

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader className="items-center text-center">
        <Avatar profile={activeProfile} size={72} />
        <CardTitle className="mt-2">{activeProfile.name}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("lockUnlockText")}</p>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="pass">{t("passphrase")}</Label>
            <PasswordInput
              id="pass"
              autoFocus
              autoComplete="current-password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
            />
          </div>
          {message && (
            <p
              role={remaining > 0 ? "timer" : "alert"}
              className="text-sm text-destructive"
            >
              {message}
            </p>
          )}
          <Button type="submit" disabled={busy || remaining > 0}>
            {busy ? "…" : t("unlockButton")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={switchProfile}
          >
            {t("switchProfile")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              window.confirm(t("deleteProfileConfirm")) &&
              deleteProfile(activeProfile.id)
            }
          >
            {t("forgotProfile")}
          </Button>
          <TutorialLink />
        </form>
      </CardContent>
    </Card>
  );
}

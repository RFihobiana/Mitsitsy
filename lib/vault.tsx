"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  KDF_ITERATIONS,
  cryptoSupported,
  decryptJson,
  deriveKey,
  encryptJson,
  fromBase64,
  isVault,
  randomBytes,
  toBase64,
} from "@/lib/crypto";
import { DEFAULT_STATE, type FinanceState } from "@/lib/finance";
import { useI18n } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

export type VaultStatus =
  "loading" | "choose" | "setup" | "locked" | "unlocked" | "unsupported";
export type UnlockResult = { ok: true } | { ok: false; wait: number };

export interface Profile {
  id: string;
  name: string;
  avatar?: string; // small JPEG data URL, deliberately unencrypted (shown on the lock screen)
}

export const MIN_PASSPHRASE_LENGTH = 10;
export const MAX_NAME_LENGTH = 24;
export const MAX_PROFILES = 8;

const PROFILES_KEY = "mitsitsy:profiles:v1";
const OLD_VAULT_KEY = "mitsitsy:vault:v1"; // single-profile storage, migrated once
const OLD_GUARD_KEY = "mitsitsy:guard:v1";
const LEGACY_KEY = "mitsitsy:data:v1"; // very old plaintext storage
const vaultKey = (id: string) => `mitsitsy:vault:v1:${id}`;
const guardKey = (id: string) => `mitsitsy:guard:v1:${id}`;
const HIDDEN_LOCK_MS = 60_000;
const MAX_WAIT_MS = 30_000;

// ---------- failed-attempt guard (per profile) ----------
interface Guard {
  failures: number;
  until: number;
}

function readGuard(id: string): Guard {
  try {
    const g = JSON.parse(localStorage.getItem(guardKey(id)) ?? "null");
    if (g && Number.isFinite(g.failures) && Number.isFinite(g.until)) {
      return {
        failures: Math.max(0, Math.floor(g.failures)),
        until: Math.min(g.until, Date.now() + MAX_WAIT_MS),
      };
    }
  } catch {
    /* ignore unreadable data */
  }
  return { failures: 0, until: 0 };
}

function writeGuard(id: string, g: Guard) {
  try {
    if (g.failures === 0) localStorage.removeItem(guardKey(id));
    else localStorage.setItem(guardKey(id), JSON.stringify(g));
  } catch {
    /* storage unavailable */
  }
}

// ---------- profile list ----------
function cleanProfile(p: unknown): Profile | null {
  const x = p as Profile;
  if (
    !x ||
    typeof x.id !== "string" ||
    typeof x.name !== "string" ||
    !/^[\w-]{1,40}$/.test(x.id)
  )
    return null;
  const avatar =
    typeof x.avatar === "string" &&
    x.avatar.startsWith("data:image/jpeg;base64,") &&
    x.avatar.length < 60_000
      ? x.avatar
      : undefined;
  return { id: x.id, name: x.name.slice(0, MAX_NAME_LENGTH), avatar };
}

function readProfiles(): { list: Profile[]; lastId: string } {
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILES_KEY) ?? "null");
    const list = Array.isArray(raw?.list)
      ? (raw.list.map(cleanProfile).filter(Boolean) as Profile[])
      : [];
    return { list, lastId: typeof raw?.lastId === "string" ? raw.lastId : "" };
  } catch {
    return { list: [], lastId: "" };
  }
}

function writeProfiles(list: Profile[], lastId: string) {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify({ list, lastId }));
  } catch {
    /* storage unavailable */
  }
}

interface Session {
  id: string;
  key: CryptoKey;
  salt: string;
  iter: number;
}

interface VaultValue {
  status: VaultStatus;
  state: FinanceState;
  setState: (next: FinanceState) => void;
  profiles: Profile[];
  activeProfile: Profile | null;
  waitUntil: number;
  selectProfile: (id: string) => void;
  startCreate: () => void;
  cancelCreate: () => void;
  switchProfile: () => void;
  createProfile: (
    name: string,
    avatar: string | undefined,
    passphrase: string,
  ) => Promise<boolean>;
  updateProfile: (patch: { name?: string; avatar?: string | null }) => void;
  deleteProfile: (id: string) => void;
  unlock: (passphrase: string) => Promise<UnlockResult>;
  lock: () => void;
  changePassphrase: (current: string, next: string) => Promise<boolean>;
  exportBackup: () => Promise<void>;
  importBackup: (text: string, passphrase: string) => Promise<boolean>;
}

const VaultContext = createContext<VaultValue | null>(null);

export function VaultProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const [status, setStatus] = useState<VaultStatus>("loading");
  const [state, setStateRaw] = useState<FinanceState>(DEFAULT_STATE);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [waitUntil, setWaitUntil] = useState(0);
  const session = useRef<Session | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const profilesRef = useRef<Profile[]>([]);
  const lastIdRef = useRef("");

  const commitProfiles = useCallback((list: Profile[], lastId?: string) => {
    if (lastId !== undefined) lastIdRef.current = lastId;
    profilesRef.current = list;
    setProfiles(list);
    writeProfiles(list, lastIdRef.current);
  }, []);

  useEffect(() => {
    if (!cryptoSupported()) return setStatus("unsupported");
    let { list, lastId } = readProfiles();

    // One-time migration of the former single vault into a first profile.
    const old = localStorage.getItem(OLD_VAULT_KEY);
    if (old && list.length === 0) {
      try {
        const id = "main";
        localStorage.setItem(vaultKey(id), old);
        const g = localStorage.getItem(OLD_GUARD_KEY);
        if (g) localStorage.setItem(guardKey(id), g);
        list = [{ id, name: `${t("profileDefault")} 1` }];
        lastId = id;
        writeProfiles(list, lastId);
        localStorage.removeItem(OLD_VAULT_KEY);
        localStorage.removeItem(OLD_GUARD_KEY);
      } catch {
        /* keep the old keys if anything failed */
      }
    }

    lastIdRef.current = lastId;
    profilesRef.current = list;
    setProfiles(list);

    if (list.length === 0) return setStatus("setup");
    const pick =
      list.find((p) => p.id === lastId) ??
      (list.length === 1 ? list[0] : undefined);
    if (pick) {
      setActiveId(pick.id);
      setWaitUntil(readGuard(pick.id).until);
      setStatus("locked");
    } else setStatus("choose");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Encrypt and store, one write at a time so saves never overlap. */
  const persist = useCallback((next: FinanceState) => {
    const s = session.current;
    if (!s) return queue.current;
    queue.current = queue.current.then(async () => {
      try {
        const vault = await encryptJson(s.key, s.salt, s.iter, next);
        localStorage.setItem(vaultKey(s.id), JSON.stringify(vault));
      } catch {
        /* storage full or unavailable: the app keeps working in memory */
      }
    });
    return queue.current;
  }, []);

  const setState = useCallback(
    (next: FinanceState) => {
      setStateRaw(next);
      void persist(next);
    },
    [persist],
  );

  const open = (s: Session, data: FinanceState) => {
    session.current = s;
    setActiveId(s.id);
    setStateRaw(data);
    setStatus("unlocked");
  };

  const clearSession = () => {
    session.current = null;
    setStateRaw(DEFAULT_STATE);
  };

  const selectProfile = useCallback(
    (id: string) => {
      if (!profilesRef.current.some((p) => p.id === id)) return;
      setActiveId(id);
      setWaitUntil(readGuard(id).until);
      commitProfiles(profilesRef.current, id);
      setStatus("locked");
    },
    [commitProfiles],
  );

  const startCreate = useCallback(() => {
    if (profilesRef.current.length < MAX_PROFILES) setStatus("setup");
  }, []);

  const cancelCreate = useCallback(() => {
    setStatus(profilesRef.current.length > 0 ? "choose" : "setup");
  }, []);

  const switchProfile = useCallback(() => {
    clearSession();
    setActiveId(null);
    setStatus(profilesRef.current.length > 0 ? "choose" : "setup");
  }, []);

  const createProfile = useCallback(
    async (
      name: string,
      avatar: string | undefined,
      passphrase: string,
    ): Promise<boolean> => {
      if (profilesRef.current.length >= MAX_PROFILES) return false;
      try {
        const id = crypto.randomUUID();
        const salt = toBase64(randomBytes(16));
        const key = await deriveKey(
          passphrase,
          fromBase64(salt),
          KDF_ITERATIONS,
        );

        let initial = DEFAULT_STATE;
        const firstEver = profilesRef.current.length === 0;
        if (firstEver) {
          try {
            const legacy = localStorage.getItem(LEGACY_KEY);
            if (legacy) initial = { ...DEFAULT_STATE, ...JSON.parse(legacy) };
          } catch {
            /* ignore unreadable legacy data */
          }
        }

        session.current = { id, key, salt, iter: KDF_ITERATIONS };
        await persist(initial);
        if (!localStorage.getItem(vaultKey(id))) {
          session.current = null;
          return false;
        }
        if (firstEver) localStorage.removeItem(LEGACY_KEY);

        const profile: Profile = {
          id,
          name:
            name.trim().slice(0, MAX_NAME_LENGTH) ||
            `${t("profileDefault")} ${profilesRef.current.length + 1}`,
          avatar,
        };
        commitProfiles([...profilesRef.current, profile], id);
        setWaitUntil(0);
        open({ id, key, salt, iter: KDF_ITERATIONS }, initial);
        return true;
      } catch {
        session.current = null;
        return false;
      }
    },
    [commitProfiles, persist, t],
  );

  const unlock = useCallback(
    async (passphrase: string): Promise<UnlockResult> => {
      const id = activeId;
      if (!id) return { ok: false, wait: 0 };
      const guard = readGuard(id);
      const secondsLeft = (until: number) =>
        Math.max(0, Math.ceil((until - Date.now()) / 1000));
      if (secondsLeft(guard.until) > 0)
        return { ok: false, wait: secondsLeft(guard.until) };

      try {
        const vault: unknown = JSON.parse(
          localStorage.getItem(vaultKey(id)) ?? "null",
        );
        if (!isVault(vault)) throw new Error("invalid vault");
        const key = await deriveKey(
          passphrase,
          fromBase64(vault.salt),
          vault.iter,
        );
        const data = (await decryptJson(key, vault)) as FinanceState;
        writeGuard(id, { failures: 0, until: 0 });
        setWaitUntil(0);
        commitProfiles(profilesRef.current, id);
        open(
          { id, key, salt: vault.salt, iter: vault.iter },
          { ...DEFAULT_STATE, ...data },
        );
        return { ok: true };
      } catch {
        const failures = guard.failures + 1;
        const until =
          failures >= 3
            ? Date.now() + Math.min(30, 2 ** (failures - 2)) * 1000
            : 0;
        writeGuard(id, { failures, until });
        setWaitUntil(until);
        return { ok: false, wait: secondsLeft(until) };
      }
    },
    [activeId, commitProfiles],
  );

  const lock = useCallback(() => {
    clearSession(); // queued writes already hold their own key reference
    setStatus("locked");
  }, []);

  const updateProfile = useCallback(
    (patch: { name?: string; avatar?: string | null }) => {
      const id = session.current?.id;
      if (!id) return;
      commitProfiles(
        profilesRef.current.map((p) => {
          if (p.id !== id) return p;
          const name = patch.name?.trim().slice(0, MAX_NAME_LENGTH);
          return {
            ...p,
            name: name || p.name,
            avatar:
              patch.avatar === null ? undefined : (patch.avatar ?? p.avatar),
          };
        }),
      );
    },
    [commitProfiles],
  );

  const deleteProfile = useCallback(
    (id: string) => {
      try {
        localStorage.removeItem(vaultKey(id));
        localStorage.removeItem(guardKey(id));
      } catch {
        /* ignore */
      }
      const list = profilesRef.current.filter((p) => p.id !== id);
      commitProfiles(list, lastIdRef.current === id ? "" : undefined);
      if (activeId === id || session.current?.id === id) {
        clearSession();
        setActiveId(null);
        setWaitUntil(0);
        setStatus(list.length > 0 ? "choose" : "setup");
      }
    },
    [activeId, commitProfiles],
  );

  /** Re-encrypts everything with a new passphrase and a new salt. */
  const changePassphrase = useCallback(
    async (current: string, next: string): Promise<boolean> => {
      const s = session.current;
      if (!s) return false;
      try {
        const vault: unknown = JSON.parse(
          localStorage.getItem(vaultKey(s.id)) ?? "null",
        );
        if (!isVault(vault)) return false;
        const oldKey = await deriveKey(
          current,
          fromBase64(vault.salt),
          vault.iter,
        );
        await decryptJson(oldKey, vault); // throws if the current passphrase is wrong
        const salt = toBase64(randomBytes(16));
        const key = await deriveKey(next, fromBase64(salt), KDF_ITERATIONS);
        await queue.current; // let pending saves finish with the old key
        session.current = { id: s.id, key, salt, iter: KDF_ITERATIONS };
        await persist(state);
        return true;
      } catch {
        return false;
      }
    },
    [persist, state],
  );

  const exportBackup = useCallback(async () => {
    await queue.current;
    const id = session.current?.id;
    const raw = id ? localStorage.getItem(vaultKey(id)) : null;
    if (!raw) return;
    const url = URL.createObjectURL(
      new Blob([raw], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `mitsitsy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const importBackup = useCallback(
    async (text: string, passphrase: string) => {
      try {
        const vault: unknown = JSON.parse(text);
        if (!isVault(vault)) return false;
        const key = await deriveKey(
          passphrase,
          fromBase64(vault.salt),
          vault.iter,
        );
        const data = (await decryptJson(key, vault)) as FinanceState;
        setState({ ...DEFAULT_STATE, ...data }); // re-encrypted with this profile's passphrase
        return true;
      } catch {
        return false;
      }
    },
    [setState],
  );

  // Auto-lock: after inactivity, or shortly after the tab/app is hidden.
  useEffect(() => {
    if (status !== "unlocked") return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(lock, ms);
    };
    const idle = () => arm(settings.autoLockMinutes * 60_000);
    const onVisibility = () =>
      document.hidden && settings.lockOnBackground
        ? arm(HIDDEN_LOCK_MS)
        : idle();
    const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, idle, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    idle();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, idle));
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [status, lock, settings.autoLockMinutes, settings.lockOnBackground]);

  const activeProfile = profiles.find((p) => p.id === activeId) ?? null;

  return (
    <VaultContext.Provider
      value={{
        status,
        state,
        setState,
        profiles,
        activeProfile,
        waitUntil,
        selectProfile,
        startCreate,
        cancelCreate,
        switchProfile,
        createProfile,
        updateProfile,
        deleteProfile,
        unlock,
        lock,
        changePassphrase,
        exportBackup,
        importBackup,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault(): VaultValue {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error("useVault must be used inside VaultProvider");
  return ctx;
}

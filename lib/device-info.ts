import { DEVICE_END, DEVICE_START } from "./feedback";

const BROWSERS: [RegExp, string][] = [
  [/Edg\/([\d.]+)/, "Edge"],
  [/OPR\/([\d.]+)/, "Opera"],
  [/SamsungBrowser\/([\d.]+)/, "Samsung Internet"],
  [/(?:Firefox|FxiOS)\/([\d.]+)/, "Firefox"],
  [/(?:Chrome|CriOS)\/([\d.]+)/, "Chrome"],
  [/Version\/([\d.]+).*Safari/, "Safari"],
];

function browserName(ua: string): string {
  for (const [re, name] of BROWSERS) {
    const m = ua.match(re);
    if (m) return `${name} ${m[1].split(".")[0]}`;
  }
  return "Unknown browser";
}

function osName(ua: string): string {
  let m = ua.match(/Android ([\d.]+)/);
  if (m) return `Android ${m[1].split(".")[0]}`;
  m = ua.match(/(?:iPhone|iPad|iPod).*OS (\d+)/);
  if (m) return `iOS ${m[1]}`;
  if (/Windows/.test(ua)) return "Windows";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Mac OS X/.test(ua)) return "macOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Unknown OS";
}

/** Text block placed inside the message box. The person can read it and delete it. */
export function buildDeviceBlock(note: string, appLang: string): string {
  const ua = navigator.userAgent;
  let timeZone = "unknown";
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    /* ignore */
  }
  const installed =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  return [
    DEVICE_START,
    note,
    `Browser: ${browserName(ua)}`,
    `System: ${osName(ua)}`,
    `Screen: ${screen.width}x${screen.height} @${window.devicePixelRatio}x`,
    `Window: ${window.innerWidth}x${window.innerHeight}`,
    `Touch screen: ${navigator.maxTouchPoints > 0 ? "yes" : "no"}`,
    `Browser language: ${navigator.language}`,
    `App language: ${appLang}`,
    `Theme: ${document.documentElement.classList.contains("dark") ? "dark" : "light"}`,
    `Installed as app: ${installed ? "yes" : "no"}`,
    `Time zone: ${timeZone}`,
    DEVICE_END,
  ].join("\n");
}

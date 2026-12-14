export const DEVICE_START = "======= DEVICE INFO =======";
export const DEVICE_END = "======= END DEVICE INFO =======";
export const MIN_USER_TEXT = 10;
export const MAX_USER_TEXT = 2000;
export const MAX_TOTAL = 3500;

/** Separates what the person wrote from the device block, wherever they typed. */
export function splitMessage(message: string): { user: string; block: string } {
  const s = message.indexOf(DEVICE_START);
  if (s < 0) return { user: message.trim(), block: "" };
  const e = message.indexOf(DEVICE_END, s);
  if (e < 0)
    return { user: message.slice(0, s).trim(), block: message.slice(s).trim() };
  return {
    user: (
      message.slice(0, s) +
      "\n" +
      message.slice(e + DEVICE_END.length)
    ).trim(),
    block: message.slice(s, e + DEVICE_END.length),
  };
}

/** Refreshes the block (for example after a language change) without touching the text around it. */
export function replaceBlock(message: string, block: string): string {
  const s = message.indexOf(DEVICE_START);
  if (s < 0) return message;
  const e = message.indexOf(DEVICE_END, s);
  const end = e < 0 ? message.length : e + DEVICE_END.length;
  return message.slice(0, s) + block + message.slice(end);
}

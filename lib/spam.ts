// Keep this list short and specific: a word that real users might write ("crypto" in a
// finance app, for example) must not be here. Edit freely.
const BLOCKED_PHRASES = [
  "viagra",
  "casino",
  "porn",
  "escort",
  "adult dating",
  "forex signals",
  "click here",
  "earn money",
  "make money fast",
  "backlinks",
  "seo service",
  "loan offer",
  "telegram @",
  "whatsapp +",
];

/** Returns why the text looks like spam, or null when it looks fine. */
export function spamReason(text: string): string | null {
  const lower = text.toLowerCase();

  const links = (lower.match(/https?:\/\/|www\./g) ?? []).length;
  if (links >= 3) return "links";

  const phrase = BLOCKED_PHRASES.find((p) => lower.includes(p));
  if (phrase) return `phrase:${phrase}`;

  if (/(.)\1{9,}/u.test(text)) return "repeated-characters";

  if (text.length >= 20) {
    const letters = (text.match(/\p{L}/gu) ?? []).length;
    if (letters / text.length < 0.4) return "few-letters";
  }
  return null;
}

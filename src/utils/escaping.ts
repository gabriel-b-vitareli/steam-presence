// Characters XML 1.0 forbids, lone surrogates, and bidi overrides that can scramble a card.
const UNSAFE =
  /[\u0000-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFFFE\uFFFF]|\p{Surrogate}/gu;

export function cleanText(value: string): string {
  return value.replace(UNSAFE, " ").replace(/\s+/g, " ").trim();
}

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeXml(value: string): string {
  return cleanText(value).replace(/[&<>"']/g, (c) => ENTITIES[c]!);
}

// Rough advance widths in em. SVG cannot measure text on the server.
function charWidth(c: string): number {
  if (/[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFF00-\uFF60]|\p{Extended_Pictographic}/u.test(c)) return 1.05;
  if (/[MW@%]/.test(c)) return 0.9;
  if (/[ilI.,:;'!| ]/.test(c)) return 0.32;
  if (/[A-Z0-9m]/.test(c)) return 0.68;
  return 0.56;
}

/** Truncates with an ellipsis so the text fits in `maxPx`. Run before escaping. */
export function fitText(value: string, maxPx: number, fontSize: number): string {
  const chars = [...cleanText(value)];
  const max = maxPx / fontSize;
  if (chars.reduce((sum, c) => sum + charWidth(c), 0) <= max) return chars.join("");
  let width = 1; // the ellipsis
  let out = "";
  for (const c of chars) {
    width += charWidth(c);
    if (width > max) break;
    out += c;
  }
  return `${out.trimEnd()}…`;
}

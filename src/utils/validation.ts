import type { CardOptions } from "../types/steam";

const FIRST_INDIVIDUAL = 76561197960265729n;
const LAST_INDIVIDUAL = 76561197960265728n + 0xffffffffn;

export function isSteamId64(value: string): boolean {
  if (!/^7656119\d{10}$/.test(value)) return false;
  const id = BigInt(value);
  return id >= FIRST_INDIVIDUAL && id <= LAST_INDIVIDUAL;
}

export const DEFAULT_OPTIONS: CardOptions = {
  theme: "dark",
  layout: "horizontal",
  showAvatar: true,
  showUsername: true,
  showStatus: true,
};

const ALLOWED: Record<string, readonly string[] | null> = {
  id: null,
  theme: ["dark", "light"],
  layout: ["horizontal", "compact"],
  show_avatar: ["true", "false"],
  show_username: ["true", "false"],
  show_status: ["true", "false"],
};

export type ParsedQuery =
  | { ok: true; id: string; options: CardOptions }
  | { ok: false; options: CardOptions };

/**
 * Strict on purpose: unknown or repeated parameters are rejected, which also
 * stops random query strings from bypassing the cache and reaching Steam.
 */
export function parseQuery(params: URLSearchParams): ParsedQuery {
  const options = { ...DEFAULT_OPTIONS };
  if (params.get("theme") === "light") options.theme = "light";
  if (params.get("layout") === "compact") options.layout = "compact";

  const seen = new Set<string>();
  for (const [key, value] of params) {
    if (!Object.hasOwn(ALLOWED, key) || seen.has(key)) return { ok: false, options };
    seen.add(key);
    const choices = ALLOWED[key];
    if (choices && !choices.includes(value)) return { ok: false, options };
  }

  const id = params.get("id") ?? "";
  if (!isSteamId64(id)) return { ok: false, options };

  options.showAvatar = params.get("show_avatar") !== "false";
  options.showUsername = params.get("show_username") !== "false";
  options.showStatus = params.get("show_status") !== "false";
  return { ok: true, id, options };
}

export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  STEAM_API_KEY?: string;
  ID_LIMITER?: RateLimiter;
  STEAM_LIMITER?: RateLimiter;
}

/** Subset of ISteamUser/GetPlayerSummaries that we read. */
export interface SteamPlayerSummary {
  steamid: string;
  personaname?: string;
  avatarfull?: string;
  personastate?: number;
  communityvisibilitystate?: number;
  gameid?: string;
  gameextrainfo?: string;
}

export type PresenceState = "playing" | "online" | "away" | "offline" | "private";
export type ErrorState = "invalid" | "not_found" | "unavailable";
export type CardState = PresenceState | ErrorState;

export interface Presence {
  state: PresenceState;
  name: string;
  avatarUrl: string | null;
  /** null for non-Steam games added to the library. */
  appId: number | null;
  gameName: string | null;
}

export interface CardOptions {
  theme: "dark" | "light";
  layout: "horizontal" | "compact";
  showAvatar: boolean;
  showUsername: boolean;
  showStatus: boolean;
}

export interface CardData {
  state: CardState;
  name?: string;
  gameName?: string | null;
  /** data: URIs only. An SVG shown through <img> cannot load remote files. */
  avatar?: string | null;
  banner?: string | null;
}

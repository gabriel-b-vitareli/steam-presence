import type { Env, Presence, PresenceState, SteamPlayerSummary } from "../types/steam";
import { SteamError } from "../utils/errors";
import { TtlCache } from "./cache";

const ENDPOINT = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/";
const TIMEOUT_MS = 4000;
const PRESENCE_TTL = 45;

export const presenceCache = new TtlCache<Presence | "not_found">(2000);

export function toPresence(player: SteamPlayerSummary): Presence {
  const base = {
    name: player.personaname ?? "Steam user",
    avatarUrl: player.avatarfull ?? null,
    appId: null,
    gameName: null,
  };
  // 3 = public. Anything else: show nothing about activity.
  if (player.communityvisibilitystate !== 3) return { ...base, state: "private" };

  if (player.gameid || player.gameextrainfo) {
    const id = Number(player.gameid);
    return {
      ...base,
      state: "playing",
      // Non-Steam games have a 64-bit gameid that is not a store AppID.
      appId: Number.isInteger(id) && id > 0 && id <= 0xffffffff ? id : null,
      gameName: player.gameextrainfo ?? null,
    };
  }

  const code = player.personastate ?? 0;
  const state: PresenceState =
    code === 0 ? "offline" : code === 2 || code === 3 || code === 4 ? "away" : "online";
  return { ...base, state };
}

async function requestPlayer(id: string, key: string): Promise<SteamPlayerSummary | undefined> {
  const url = new URL(ENDPOINT);
  url.searchParams.set("key", key);
  url.searchParams.set("steamids", id);

  let body: unknown;
  try {
    const response = await fetch(url.toString(), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new SteamError(response.status === 429 ? "rate_limited" : "upstream");
    body = await response.json();
  } catch (error) {
    if (error instanceof SteamError) throw error;
    if (error instanceof SyntaxError) throw new SteamError("bad_response");
    throw new SteamError((error as Error)?.name === "TimeoutError" ? "timeout" : "upstream");
  }

  const players = (body as { response?: { players?: unknown } })?.response?.players;
  if (!Array.isArray(players)) throw new SteamError("bad_response");
  return (players as SteamPlayerSummary[]).find((p) => p?.steamid === id);
}

export async function getPresence(id: string, env: Env): Promise<Presence> {
  let result = presenceCache.get(id);
  if (!result) {
    if (!env.STEAM_API_KEY) throw new SteamError("not_configured");
    if (env.ID_LIMITER && !(await env.ID_LIMITER.limit({ key: id })).success) {
      throw new SteamError("rate_limited");
    }
    if (env.STEAM_LIMITER && !(await env.STEAM_LIMITER.limit({ key: "steam" })).success) {
      throw new SteamError("rate_limited");
    }
    const player = await requestPlayer(id, env.STEAM_API_KEY);
    result = player ? toPresence(player) : "not_found";
    presenceCache.set(id, result, PRESENCE_TTL);
  }
  if (result === "not_found") throw new SteamError("not_found");
  return result;
}

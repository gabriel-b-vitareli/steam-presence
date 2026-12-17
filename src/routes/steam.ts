import { renderCard } from "../generators/svg-card";
import { getAvatar, getBanner } from "../services/game-image";
import { getPresence } from "../services/steam-api";
import type { CardData, CardOptions, Env } from "../types/steam";
import { SteamError } from "../utils/errors";
import { parseQuery } from "../utils/validation";

async function svgResponse(
  request: Request,
  data: CardData,
  options: CardOptions,
  status: number,
  cacheControl: string,
): Promise<Response> {
  const svg = renderCard(data, options);
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(svg));
  const etag = `"${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")}"`;
  const headers = new Headers({
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": cacheControl,
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'",
  });
  // No Vary: the card depends only on the URL, never on request headers.
  const known = request.headers.get("If-None-Match")?.split(",").map((t) => t.trim().replace(/^W\//, ""));
  if (status === 200 && known?.includes(etag)) return new Response(null, { status: 304, headers });
  return new Response(request.method === "HEAD" ? null : svg, { status, headers });
}

const FRESH = "public, max-age=45, stale-while-revalidate=15, stale-if-error=300";
const SHORT = "public, max-age=30, stale-if-error=0";

export async function handleSteam(request: Request, env: Env): Promise<Response> {
  const query = parseQuery(new URL(request.url).searchParams);
  if (!query.ok) {
    return svgResponse(request, { state: "invalid" }, query.options, 400, "public, max-age=300");
  }

  try {
    const presence = await getPresence(query.id, env);
    const [avatar, banner] = await Promise.all([
      query.options.showAvatar && presence.avatarUrl ? getAvatar(presence.avatarUrl) : null,
      presence.appId ? getBanner(presence.appId) : null,
    ]);
    return await svgResponse(
      request,
      { state: presence.state, name: presence.name, gameName: presence.gameName, avatar, banner },
      query.options,
      200,
      FRESH,
    );
  } catch (error) {
    const code = error instanceof SteamError ? error.code : "internal";
    if (code !== "not_found") console.warn(`steam card failed: ${code}`);
    // Status 200 on purpose: GitHub's image proxy shows a broken image otherwise.
    const state = code === "not_found" ? "not_found" : "unavailable";
    return svgResponse(request, { state }, query.options, 200, SHORT);
  }
}

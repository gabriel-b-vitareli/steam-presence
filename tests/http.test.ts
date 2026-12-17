import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import { imageCache, isSteamImageUrl } from "../src/services/game-image";
import { presenceCache } from "../src/services/steam-api";
import type { Env } from "../src/types/steam";

// All Steam responses here are test fixtures; production code never fakes data.
const ID = "76561198000000000";
const env: Env = { STEAM_API_KEY: "TEST-SECRET-KEY" };
const jpeg = () => new Response(new Uint8Array(3000).fill(1).map((b, i) => (i === 0 ? 0xff : i === 1 ? 0xd8 : b)));

const player = (extra: object = {}) => ({
  steamid: ID, personaname: "Fixture", communityvisibilitystate: 3, personastate: 1,
  avatarfull: "https://avatars.steamstatic.com/a.jpg", ...extra,
});
const api = (p: object) => Response.json({ response: { players: [p] } });

const mockFetch = vi.fn<(url: string) => Promise<Response>>();
const get = (path = `/api/steam?id=${ID}`, init?: RequestInit, e = env) =>
  worker.fetch(new Request(`https://sp.test${path}`, init), e);

function steamReturns(p: object, classicBanner = true) {
  mockFetch.mockImplementation(async (url) => {
    if (url.startsWith("https://api.steampowered.com")) return api(p);
    if (url.includes("appdetails")) {
      return Response.json({ "620": { data: { header_image: "https://shared.akamai.steamstatic.com/h/header.jpg" } } });
    }
    if (url.startsWith("https://cdn.akamai") && !classicBanner) return new Response("", { status: 404 });
    return jpeg();
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  presenceCache.clear();
  imageCache.clear();
  mockFetch.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("GET /api/steam", () => {
  it("renders a player in game with embedded images", async () => {
    steamReturns(player({ gameid: "620", gameextrainfo: "Portal 2" }));
    const res = await get();
    const svg = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/svg+xml; charset=utf-8");
    expect(res.headers.get("Cache-Control")).toContain("max-age=45");
    expect(svg).toContain("Portal 2");
    expect(svg.match(/data:image\/jpeg;base64,/g)).toHaveLength(2);
    expect(svg).not.toContain("TEST-SECRET-KEY");
  });

  it("falls back to the store banner for newer games", async () => {
    steamReturns(player({ gameid: "620", gameextrainfo: "Portal 2" }), false);
    const svg = await (await get()).text();
    expect(mockFetch.mock.calls.some(([u]) => u.startsWith("https://shared.akamai"))).toBe(true);
    expect(svg.match(/data:image/g)).toHaveLength(2);
  });

  it.each([
    [{ personastate: 0 }, "Offline"],
    [{ personastate: 1 }, "Online"],
    [{ personastate: 3 }, "Away"],
    [{ communityvisibilitystate: 1, gameextrainfo: "Secret" }, "Profile is private"],
  ])("renders %o", async (extra, expected) => {
    steamReturns(player(extra));
    const svg = await (await get()).text();
    expect(svg).toContain(expected);
    expect(svg).not.toContain("Secret");
  });

  it("reuses the Steam response across card styles", async () => {
    steamReturns(player());
    await get();
    await get(`/api/steam?id=${ID}&theme=light`);
    expect(mockFetch.mock.calls.filter(([u]) => u.includes("GetPlayerSummaries"))).toHaveLength(1);
  });

  it("answers 304 to a matching ETag", async () => {
    steamReturns(player());
    const etag = (await get()).headers.get("ETag")!;
    expect((await get(undefined, { headers: { "If-None-Match": etag } })).status).toBe(304);
  });

  it.each([
    ["HTTP 500", async () => new Response("secret detail", { status: 500 })],
    ["bad JSON", async () => new Response("<html>")],
    ["network", async () => { throw new TypeError("boom TEST-SECRET-KEY"); }],
    ["timeout", async () => { throw new DOMException("t", "TimeoutError"); }],
  ])("shows a safe card on %s", async (_label, impl) => {
    mockFetch.mockImplementation(impl);
    const res = await get();
    const svg = await res.text();
    expect(res.status).toBe(200);
    expect(svg).toContain("Status unavailable");
    expect(svg).not.toMatch(/secret|boom|TEST-SECRET-KEY/i);
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("TEST-SECRET-KEY");
  });

  it("handles unknown players, missing key and rate limiting", async () => {
    mockFetch.mockImplementation(async () => Response.json({ response: { players: [] } }));
    expect(await (await get()).text()).toContain("Profile not found");
    presenceCache.clear();
    expect(await (await get(undefined, undefined, {})).text()).toContain("Status unavailable");
    mockFetch.mockClear();
    const limited: Env = { ...env, ID_LIMITER: { limit: async () => ({ success: false }) } };
    await get(undefined, undefined, limited);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("returns 400 without calling Steam for bad parameters", async () => {
    const res = await get("/api/steam?id=1&url=https://evil.test");
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain("image/svg+xml");
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe("other routes", () => {
  it("reports health without secrets", async () => {
    const res = await get("/api/health");
    expect(res.headers.get("Content-Type")).toContain("application/json");
    const body = await res.text();
    expect(body).toContain('"status":"ok"');
    expect(body).not.toContain("TEST-SECRET-KEY");
  });

  it("rejects other methods and paths", async () => {
    expect((await get("/api/steam", { method: "POST" })).status).toBe(405);
    expect((await get("/nope")).status).toBe(404);
  });

  it("only fetches images from Steam hosts", () => {
    expect(isSteamImageUrl("https://avatars.steamstatic.com/a.jpg")).toBe(true);
    for (const url of ["http://avatars.steamstatic.com/a.jpg", "https://steamstatic.com.evil.test/a", "https://evil.test/", "file:///etc/passwd"]) {
      expect(isSteamImageUrl(url), url).toBe(false);
    }
  });
});

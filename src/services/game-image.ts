import { TtlCache } from "./cache";

const TIMEOUT_MS = 3000;
const MAX_BYTES = 400_000;
// Steam answers some missing banners with a ~1.4 kB blank JPEG and status 200.
const MIN_BANNER_BYTES = 2000;
const DAY = 86_400;

// An empty string records "not available", to avoid retrying on every request.
export const imageCache = new TtlCache<string>(120);

/** Only Steam-owned HTTPS hosts are ever fetched. Users cannot supply URLs. */
export function isSteamImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      (url.hostname.endsWith(".steamstatic.com") || url.hostname === "steamcdn-a.akamaihd.net")
    );
  } catch {
    return false;
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** Trusts the file signature, not the Content-Type header. */
function sniff(bytes: Uint8Array): "image/jpeg" | "image/png" | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e) return "image/png";
  return null;
}

async function download(url: string, minBytes = 1): Promise<string | null> {
  if (!isSteamImageUrl(url)) return null;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "manual",
    });
    if (!response.ok || Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) {
      await response.body?.cancel();
      return null;
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const type = sniff(bytes);
    if (!type || bytes.length < minBytes || bytes.length > MAX_BYTES) return null;
    return `data:${type};base64,${toBase64(bytes)}`;
  } catch {
    return null;
  }
}

/** Store lookup (public, unofficial) for newer games with hashed image paths. */
async function storeHeaderUrl(appId: number): Promise<string | null> {
  try {
    const response = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&filters=basic`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as Record<string, { data?: { header_image?: unknown } }>;
    const url = body?.[String(appId)]?.data?.header_image;
    return typeof url === "string" ? url : null;
  } catch {
    return null;
  }
}

export async function getBanner(appId: number): Promise<string | null> {
  const key = `app:${appId}`;
  const cached = imageCache.get(key);
  if (cached !== undefined) return cached || null;

  let image = await download(
    `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/header.jpg`,
    MIN_BANNER_BYTES,
  );
  if (!image) {
    const fallback = await storeHeaderUrl(appId);
    if (fallback) image = await download(fallback, MIN_BANNER_BYTES);
  }
  imageCache.set(key, image ?? "", image ? DAY : 300);
  return image;
}

export async function getAvatar(url: string): Promise<string | null> {
  const cached = imageCache.get(url);
  if (cached !== undefined) return cached || null;
  const image = await download(url);
  imageCache.set(url, image ?? "", image ? DAY : 300);
  return image;
}

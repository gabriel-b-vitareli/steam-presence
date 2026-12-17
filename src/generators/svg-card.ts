import type { CardData, CardOptions, CardState } from "../types/steam";
import { escapeXml, fitText } from "../utils/escaping";

const THEMES = {
  dark: { bg: "#171d25", panel: "#1e2837", line: "#323f52", text: "#f2f5f8", muted: "#9fadbd" },
  light: { bg: "#ffffff", panel: "#eaf0f6", line: "#cfd9e4", text: "#17212e", muted: "#546376" },
};

// Steam's familiar status colours; darker variants keep contrast on white.
const COLORS = {
  playing: ["#90ba3c", "#4c7a0b"],
  online: ["#57cbde", "#14758a"],
  away: ["#e3b341", "#8a6100"],
  other: ["#8b96a3", "#66717e"],
};

const COPY: Record<CardState, { status: string; title: string; hint: string }> = {
  playing: { status: "In game", title: "Playing a game", hint: "" },
  online: { status: "Online", title: "Online", hint: "Not playing anything right now" },
  away: { status: "Away", title: "Away", hint: "Not playing anything right now" },
  offline: { status: "Offline", title: "Offline", hint: "Not playing anything right now" },
  private: { status: "Private", title: "Profile is private", hint: "Activity is not visible" },
  invalid: { status: "Check the URL", title: "Invalid card link", hint: "Use a 17-digit SteamID64" },
  not_found: { status: "Not found", title: "Profile not found", hint: "Check the SteamID64" },
  unavailable: { status: "Unavailable", title: "Status unavailable", hint: "Please try again shortly" },
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

function text(
  x: number, y: number, value: string, size: number, fill: string, maxPx: number, extra = "",
): string {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${extra}>${escapeXml(fitText(value, maxPx, size))}</text>`;
}

function image(href: string, x: number, y: number, w: number, h: number, clip: string): string {
  // Only our own base64 data URIs are accepted.
  if (!/^data:image\/(jpeg|png|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(href)) return "";
  return `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clip})"/>`;
}

function avatar(data: CardData, x: number, y: number, size: number, muted: string): string {
  const clip = `<clipPath id="av"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="6"/></clipPath>`;
  const picture = data.avatar ? image(data.avatar, x, y, size, size, "av") : "";
  if (picture) return clip + picture;
  const cx = x + size / 2;
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="6" fill="${muted}" opacity=".25"/><circle cx="${cx}" cy="${y + size * 0.39}" r="${size * 0.17}" fill="${muted}"/><path d="M${x + size * 0.2} ${y + size * 0.86}a${size * 0.3} ${size * 0.26} 0 0 1 ${size * 0.6} 0z" fill="${muted}"/>`;
}

/** Artwork area used when there is no banner: rings like a presence signal. */
function placeholder(
  x: number, y: number, w: number, h: number, panel: string, color: string,
): string {
  const cx = x + w / 2;
  const cy = y + h * 0.36;
  const r = h * 0.11;
  const rings = [2.1, 3.4, 4.9]
    .map((k, i) => `<circle cx="${cx}" cy="${cy}" r="${r * k}" fill="none" stroke="${color}" stroke-opacity="${0.32 - i * 0.09}" stroke-width="1.5"/>`)
    .join("");
  return `<g clip-path="url(#art)"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${panel}"/>${rings}<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/></g>`;
}

export function renderCard(data: CardData, options: CardOptions): string {
  const theme = THEMES[options.theme];
  const playing = data.state === "playing";
  const tone = playing || data.state === "online" || data.state === "away" ? data.state : "other";
  const color = COLORS[tone as keyof typeof COLORS][options.theme === "dark" ? 0 : 1]!;
  // With the status hidden, idle cards must not spell it out in the headline either.
  const idle = data.state === "online" || data.state === "away" || data.state === "offline";
  const copy = idle && !options.showStatus
    ? { status: "", title: "Not playing right now", hint: "" }
    : COPY[data.state];
  const title = playing ? data.gameName || copy.title : copy.title;

  const compact = options.layout === "compact";
  const width = compact ? 440 : 460;
  const height = compact ? 100 : 291;
  // 460x215 is the native header.jpg size; compact keeps the same ratio.
  const art = compact ? { x: 8, y: 8, w: 180, h: 84 } : { x: 0, y: 0, w: 460, h: 215 };

  const banner = playing && data.banner ? image(data.banner, art.x, art.y, art.w, art.h, "art") : "";
  let body = banner || placeholder(art.x, art.y, art.w, art.h, theme.panel, color);
  if (!banner && !compact) {
    body += text(230, 165, title, 22, theme.text, 420, ' text-anchor="middle" font-weight="700"');
    const hint = playing ? "No artwork available" : copy.hint;
    body += text(230, 190, hint, 13, theme.muted, 420, ' text-anchor="middle"');
  }

  const hasPlayer = data.name !== undefined;
  const showAvatar = options.showAvatar && hasPlayer;
  const name = options.showUsername && hasPlayer ? data.name! : "";
  const size = compact ? 26 : 48;
  const left = compact ? 200 : showAvatar ? 76 : 16;
  const right = width - (compact ? 12 : 64);
  const dot = (x: number, y: number) =>
    options.showStatus
      ? `<circle cx="${x}" cy="${y}" r="4" fill="${color}">${playing ? '<animate attributeName="opacity" values="1;.35;1" dur="2.4s" repeatCount="indefinite"/>' : ""}</circle>`
      : "";

  if (compact) {
    body += text(left, 31, title, 15, theme.text, right - left, ' font-weight="700"');
    if (options.showStatus) {
      body += dot(left + 4, 47) + text(left + 14, 51, copy.status, 12, color, 150);
    }
    const x = showAvatar ? left + size + 8 : left;
    if (showAvatar) body += avatar(data, left, 62, size, theme.muted);
    if (name) body += text(x, 80, name, 12, theme.muted, width - 62 - x);
    body += text(width - 12, 88, "Steam", 10, theme.muted, 40, ' text-anchor="end" font-weight="600"');
  } else {
    if (showAvatar) body += avatar(data, 16, 229, size, theme.muted);
    // Below the artwork, never over it, so contrast does not depend on the image.
    const main = playing ? title : name || title;
    body += text(left, 249, main, 17, theme.text, right - left, ' font-weight="700"');
    let x = left;
    if (options.showStatus) {
      body += dot(x + 4, 267) + text(x + 14, 271, copy.status, 13, color, 110);
      x += 14 + Math.ceil(copy.status.length * 7.4) + 14;
    }
    if (playing && name) body += text(x, 271, name, 13, theme.muted, right - x);
    body += text(width - 16, 271, "Steam", 11, theme.muted, 44, ' text-anchor="end" font-weight="600"');
  }

  const label = [name, options.showStatus ? copy.status : "", title].filter(Boolean).join(", ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(label)}" font-family="${FONT}">
<title>${escapeXml(label)}</title>
<defs><clipPath id="card"><rect width="${width}" height="${height}" rx="10"/></clipPath><clipPath id="art"><rect x="${art.x}" y="${art.y}" width="${art.w}" height="${art.h}"${compact ? ' rx="6"' : ""}/></clipPath></defs>
<g clip-path="url(#card)"><rect width="${width}" height="${height}" fill="${theme.bg}"/>${body}</g>
<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="9.5" fill="none" stroke="${theme.line}"/>
</svg>`;
}

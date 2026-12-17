import { describe, expect, it } from "vitest";
import { renderCard } from "../src/generators/svg-card";
import { escapeXml, fitText } from "../src/utils/escaping";
import { DEFAULT_OPTIONS, isSteamId64, parseQuery } from "../src/utils/validation";

const ID = "76561198000000000";

describe("Steam ID and parameters", () => {
  it("accepts individual SteamID64s only", () => {
    expect(isSteamId64(ID)).toBe(true);
    for (const bad of ["", "123", "76561197960265728", "76561197900000000", `${ID}0`, "7656119800000000a", ` ${ID}`]) {
      expect(isSteamId64(bad), bad).toBe(false);
    }
  });

  it("applies options and defaults", () => {
    const q = parseQuery(new URLSearchParams(`id=${ID}&theme=light&layout=compact&show_avatar=false`));
    expect(q).toMatchObject({ ok: true, options: { theme: "light", layout: "compact", showAvatar: false, showStatus: true } });
  });

  it("rejects unknown, repeated and malicious parameters", () => {
    for (const query of [
      `id=${ID}&x=1`, `id=${ID}&id=${ID}`, `id=${ID}&theme=<svg>`,
      `id=${ID}&show_status=yes`, `id=${ID}&__proto__=1`, "theme=dark",
    ]) {
      expect(parseQuery(new URLSearchParams(query)).ok, query).toBe(false);
    }
  });
});

describe("SVG escaping and rendering", () => {
  it("escapes markup and strips characters XML forbids", () => {
    expect(escapeXml(`<a b="c">&'\u0000\uD800\u202E`)).toBe("&lt;a b=&quot;c&quot;&gt;&amp;&#39;");
  });

  it("truncates long text without splitting emoji", () => {
    const out = fitText("🎮".repeat(100), 100, 17);
    expect(out.endsWith("…")).toBe(true);
    expect(escapeXml(out)).toBe(out);
  });

  it("never lets names inject elements or remote images", () => {
    const svg = renderCard(
      { state: "playing", name: '"/><script>x</script>', gameName: "<image href='x'>", banner: "https://evil.test/a.png" },
      DEFAULT_OPTIONS,
    );
    expect(svg).not.toContain("<script");
    expect(svg).not.toContain("<image");
    expect(svg).not.toContain("evil.test");
  });

  it("renders every state in every layout and theme", () => {
    const states = ["playing", "online", "away", "offline", "private", "invalid", "not_found", "unavailable"] as const;
    for (const state of states) {
      for (const layout of ["horizontal", "compact"] as const) {
        for (const theme of ["dark", "light"] as const) {
          const svg = renderCard({ state, name: "Player", gameName: "Game" }, { ...DEFAULT_OPTIONS, layout, theme });
          expect(svg.startsWith("<svg")).toBe(true);
          expect(svg).not.toMatch(/undefined|NaN/);
        }
      }
    }
  });

  it("honours visibility options", () => {
    const svg = renderCard(
      { state: "playing", name: "HiddenName", gameName: "Game" },
      { ...DEFAULT_OPTIONS, showUsername: false, showStatus: false, showAvatar: false },
    );
    expect(svg).not.toContain("HiddenName");
    expect(svg).not.toContain("In game");
  });

  it("hides idle status completely when show_status is false", () => {
    const svg = renderCard({ state: "offline", name: "P" }, { ...DEFAULT_OPTIONS, showStatus: false });
    expect(svg).not.toContain("Offline");
  });
});

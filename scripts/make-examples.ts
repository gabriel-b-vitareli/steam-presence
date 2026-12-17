// Regenerates the illustrative cards in public/. The game and player are placeholders.
import { writeFileSync } from "node:fs";
import { renderCard } from "../src/generators/svg-card";
import { DEFAULT_OPTIONS } from "../src/utils/validation";

const art = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><rect width="460" height="215" fill="#14283f"/><circle cx="340" cy="86" r="52" fill="#f0b35a"/><path d="M0 160L110 82l82 62 78-48 190 92v27H0z" fill="#2c5478"/><path d="M0 190l140-52 120 50 90-30 110 40v17H0z" fill="#0e1b2b"/><text x="24" y="44" font-family="Arial" font-size="24" font-weight="700" fill="#fff">Game banner</text></svg>`;
const banner = `data:image/svg+xml;base64,${btoa(art)}`;
const data = { state: "playing" as const, name: "Your name", gameName: "Example Game", banner };

writeFileSync("public/example.svg", renderCard(data, DEFAULT_OPTIONS));
writeFileSync("public/example-compact.svg", renderCard(data, { ...DEFAULT_OPTIONS, layout: "compact", theme: "light" }));
writeFileSync("public/example-online.svg", renderCard({ state: "online", name: "Your name" }, DEFAULT_OPTIONS));

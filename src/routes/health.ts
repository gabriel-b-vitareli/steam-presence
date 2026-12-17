import type { Env } from "../types/steam";

export function handleHealth(env: Env): Response {
  return Response.json(
    {
      status: "ok",
      service: "steampresence",
      version: "1.0.0",
      steamKeyConfigured: Boolean(env.STEAM_API_KEY),
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

import { handleHealth } from "./routes/health";
import { handleSteam } from "./routes/steam";
import type { Env } from "./types/steam";

function plain(status: number, message: string, extra: Record<string, string> = {}): Response {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return plain(405, "Method not allowed", { Allow: "GET, HEAD" });
      }
      const { pathname } = new URL(request.url);
      if (pathname === "/api/steam") return await handleSteam(request, env);
      if (pathname === "/api/health") return handleHealth(env);
      return plain(404, "Not found");
    } catch {
      console.error("unhandled request error");
      return plain(500, "Something went wrong");
    }
  },
};

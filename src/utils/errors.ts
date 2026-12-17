export type SteamErrorCode =
  | "not_configured"
  | "rate_limited"
  | "timeout"
  | "upstream"
  | "bad_response"
  | "not_found";

/** Carries a code only, so URLs (and the API key in them) never travel with errors. */
export class SteamError extends Error {
  constructor(readonly code: SteamErrorCode) {
    super(code);
    this.name = "SteamError";
  }
}

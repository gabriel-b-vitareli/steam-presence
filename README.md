# SteamPresence

**Show what you're playing on Steam, right in your GitHub profile.**

![Example SteamPresence card](./public/example.svg)

<sub>Illustrative card with placeholder data.</sub>

SteamPresence is a free, open source service running on Cloudflare Workers. It returns a self-contained SVG card with the game banner, your avatar, name and status.

> **You do not need a Steam API key, an account here, or any code.** The key is provided only by whoever runs the shared server.

## Add it to your README

1. Find your **SteamID64** (below).
2. Make your Steam activity **public** (below).
3. Paste this line into your README, replacing the domain and ID:

```markdown
![SteamPresence](https://YOUR-DOMAIN/api/steam?id=76561198000000000)
```

To make the card link to your profile:

```markdown
[![SteamPresence](https://YOUR-DOMAIN/api/steam?id=76561198000000000)](https://steamcommunity.com/profiles/76561198000000000)
```

The home page of the service has a builder with live preview.

## Customize

| Parameter | Values | Default |
|---|---|---|
| `id` | your 17-digit SteamID64 (required) | |
| `theme` | `dark`, `light` | `dark` |
| `layout` | `horizontal` (460×291), `compact` (440×100) | `horizontal` |
| `show_avatar` | `true`, `false` | `true` |
| `show_username` | `true`, `false` | `true` |
| `show_status` | `true`, `false` | `true` |

```text
/api/steam?id=76561198000000000&theme=light
/api/steam?id=76561198000000000&layout=compact
/api/steam?id=76561198000000000&show_avatar=false&show_username=false
```

Unknown or repeated parameters are rejected.

| Compact, light | Online, not playing |
|---|---|
| ![Compact](./public/example-compact.svg) | ![Online](./public/example-online.svg) |

Cards exist for: in game, online, away, offline, private profile, profile not found, service unavailable and invalid link.

## Find your SteamID64

- **In Steam:** click your account name → **Account details**. The Steam ID is shown near the top.
- **From your profile URL:** in `steamcommunity.com/profiles/76561198000000000`, the number is your ID.
- **With a custom URL** (`steamcommunity.com/id/name`): open `steamcommunity.com/id/name?xml=1` and look for `<steamID64>`.

## Steam privacy requirements

Go to your profile → **Edit profile** → **Privacy settings** and set:

- **My profile:** Public
- **Game details:** Public (otherwise Steam does not report your game)

If you appear **Invisible** or **Offline** in Steam, the card shows you as offline. Anyone with your card URL can see what the card shows.

## Caching

| Layer | Duration |
|---|---|
| Cloudflare [Workers Caching](https://developers.cloudflare.com/workers/cache/) | 45 s, plus up to 15 s stale while refreshing (30 s for "unavailable") |
| Player data, per Worker instance | 45 s |
| Banners and avatars, per Worker instance | 24 h (failures: 5 min) |
| GitHub image proxy and your browser | follows `Cache-Control`, outside our control |

Updates are **not instant**: expect about a minute, sometimes longer on GitHub. If refreshing fails with a server error, Cloudflare may serve the previous card for up to 5 minutes. Responses carry an `ETag`. There is no `Vary` header because a card depends only on its URL.

## Known limitations

- A README image cannot update while the page stays open.
- Vanity names are not accepted, only SteamID64.
- Games added to Steam from outside the store ("non-Steam games") have no banner.
- The classic `header.jpg` URL is missing or blank for some newer games. SteamPresence then asks the Steam store's `appdetails` endpoint for the image. That endpoint is unofficial and may change or throttle, in which case a drawn placeholder appears.
- Card text is in English. Text width is estimated, so very long names are truncated.
- Free plan ceilings: 100,000 Worker requests per day and 10 ms CPU per request. Cache hits count as requests too.
- The Steam Web API terms limit a key to 100,000 calls per day.
- Rate limits are approximate and counted per Cloudflare location. They reduce abuse but do not guarantee the daily Steam limit.

## API

- `GET /api/steam`: the SVG card (`image/svg+xml; charset=utf-8`). Returns `400` with an SVG for invalid parameters. Steam failures return `200` with an explanatory card, so GitHub does not show a broken image.
- `GET /api/health`: JSON with `status`, `version` and whether a key is configured. It does not call Steam.

## Run locally

Requires Node.js 22 or newer.

```bash
git clone https://github.com/gabriel-b-vitareli/steam-presence.git
cd steam-presence
npm install
cp .dev.vars.example .dev.vars   # put your key in it
npm run dev                      # http://localhost:8787
npm run check                    # types, tests, deploy dry run
```

## Get a Steam Web API key (operators only)

Sign in at <https://steamcommunity.com/dev/apikey>, enter your domain and accept the terms. Steam does not issue keys to limited accounts. Keep the key secret: never commit it. `.dev.vars` is already ignored by Git.

## Deploy to Cloudflare Workers

1. Create a free account at <https://dash.cloudflare.com/sign-up> and verify your email.
2. Install dependencies: `npm install`
3. Sign in: `npx wrangler login`
4. Deploy: `npm run deploy`. On the first deploy Wrangler may ask you to register your `workers.dev` subdomain.
5. Store the key: `npx wrangler secret put STEAM_API_KEY` and paste it when asked.
6. Open `https://steampresence.YOUR-SUBDOMAIN.workers.dev/api/health` and check `steamKeyConfigured: true`.

The address is `https://<name>.<subdomain>.workers.dev`: `name` comes from `wrangler.toml`, and the subdomain is set under **Workers & Pages** in the dashboard (`workers_dev = true` keeps the route on).

The `namespace_id` values under `[[ratelimits]]` must be unique in your account; change them if you already use them. A custom domain is optional.

After publishing your fork, replace `YOUR-USERNAME` in `public/index.html` and this file.

### Automatic deploys from GitHub (optional)

1. Push the repository to GitHub, including `package-lock.json`.
2. In the Cloudflare dashboard open **Workers & Pages** → your Worker → **Settings** → **Build** and connect the repository.
3. Use `npm run deploy` as the deploy command. The Worker name in the dashboard must match `name` in `wrangler.toml`.
4. Keep `STEAM_API_KEY` as a **secret** under **Settings** → **Variables and Secrets**, not as a build variable.

The included GitHub Actions workflow only validates; it needs no secrets.

## Security

Strict parameter and SteamID64 validation, escaped SVG text, images fetched only from Steam hosts with size and type checks, request timeouts, generic error cards, and no logging of the API key.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE). Not affiliated with or endorsed by Valve. Steam is a trademark of Valve Corporation.

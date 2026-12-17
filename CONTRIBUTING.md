# Contributing

Bug reports and pull requests are welcome.

1. Fork the repository and create a branch.
2. `npm install`
3. Make your change and add a test for it.
4. `npm run check` (type check, tests and a deploy dry run).
5. Open a pull request describing what changed and why. Include a screenshot for visual changes.

Guidelines:

- Keep runtime dependencies at zero and CPU use low (Workers Free allows 10 ms per request).
- Escape every piece of text placed in an SVG, and never fetch a URL supplied by a user.
- Never commit API keys or `.dev.vars`, and never log a Steam API URL.
- Test fixtures belong in `tests/` only. Production code must not invent player or game data.
- If you change card visuals, run `npm run examples`.

Please report security problems privately through GitHub's "Report a vulnerability" button, not in a public issue.

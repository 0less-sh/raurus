# @raurus/e2e

Private internal Playwright + Vitest E2E harness for Raurus examples. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Layout

- `src/server.ts` — resolves workspace binaries, allocates a localhost port, starts an example dev server in its own process group, waits for an HTTP readiness response or early child exit without deadline polling, captures bounded logs for failures, and stops the whole process tree gracefully before escalating to `SIGKILL`.
- `src/browser.ts` — launches headless Chromium once per suite and creates an isolated `BrowserContext`/`Page` per test with a stable viewport.
- `src/raurus.ts` — shared Raurus and built-in Admin flows: edit mode enter/exit, direct/Drawer text edits, Drawer link edits, image uploads, publish, saved placeholder assertions, setup/login/logout, dialogs, and owner `storageState`.
- `src/assets.fixture.ts` — `E2E_FIXTURES` and `e2eFixturePath(name)` resolving `fixtures/` (`cover.png`, `replacement.png`, `disallowed.svg`).
- `src/index.ts` — package entry re-exporting helpers and Playwright types.

## Conventions

- This package is `"private": true` and never published or versioned by Changesets. Consumers are example `devDependencies` only.
- Every example `test` script builds this package before running `vp test run`; the package build is cached by Vite Task like other workspace packages.
- Tests own their lifecycle explicitly: start server + browser in `beforeAll`, create a fresh browser context/page in `beforeEach`, close the context in `afterEach`, then close browser/stop server/remove temporary state in `afterAll`.
- Server-backed example tests isolate storage per suite (temporary SQLite/uploads for `tstart`; `RAURUS_E2E_STATE_DIR` temp state for Cloudflare examples) and reuse owner `storageState` across tests that need an owner session.
- Keep fixture files real and valid: uploaded image fixtures must decode in Chromium, and `disallowed.svg` exercises MIME-type rejection.
- Playwright browsers are cached in CI by `.github/workflows/ci.yml` (covered by the Playwright cache); locally install Chromium once with `pnpm exec --filter @raurus/core-ui -- playwright install chromium`.

## Testing

- `vp test run` covers fixture asset validity, workspace binary lookup, and localhost port allocation.
- `pnpm --filter @raurus/e2e typecheck` checks types; build with `pnpm --filter @raurus/e2e build` (`vp pack`).

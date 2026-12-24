# Vinext Example

`vinext` is a vinext App Router app on Vite+ demonstrating `@raurus/vinext` (including its re-exported `@raurus/react` client API and stylesheet) and the single `@raurus/server` entry. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- App Router lives in `app/` using vinext's Vite plugin without the Next.js or Turbopack CLI dependency.
- `proxy.ts` sets the `x-raurus-pathname` request header via `createRaurusPathnameRequestHeaders` and `NextResponse.next({ request: { headers } })` for page routes (excluding `_raurus`, `_next`, `favicon.ico`).
- `app/layout.tsx` sets `<html className="dark">` (dark mode default), imports `@raurus/vinext/style.css` before `./globals.css` (which defines the class-based `dark` variant with `@custom-variant dark`), reads `await headers()`/`await cookies()`, loads the published snapshot through `@raurus/vinext/server`'s `loadRaurusVinextSnapshot(raurus, { headers, cookies, origin })`, and wraps children in `RaurusVinextProvider` with `snapshot`. The provider remounts by `usePathname()` from `next/navigation` so client navigation fetches the new route; snapshot mismatch falls back to client fetch. Admin/API paths use defaults `/_raurus` and `/_raurus/api`. `app/page.tsx` imports `RaurusEditableText`, `RaurusEditableLink`, and `RaurusEditableImage` from `@raurus/vinext` with direct string children, `as`/`src`/`alt`/`href` props, styling on the editable components, and light base + `dark:` utility pairs.
- `lib/env.ts` validates environment variables with `@t3-oss/env-core` and ArkType (`emptyStringAsUndefined: true`), including local path defaults, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` (minimum 32 characters), optional `RAURUS_SIGNING_SECRET`/`RAURUS_SETUP_TOKEN`, and `NODE_ENV`. Local config files are `.env` (gitignored) and `.env.example`.
- `vite.config.ts` marks `react-dom` in `serverExternalPackages` so server-rendered `@raurus/server` admin pages load the Node renderer instead of the `react-server` stub. Its Rolldown `onwarn` filters vinext's generated RSC ineffective-dynamic-import warnings and missing timing labels on vinext's client code-splitting groups.
- `lib/raurus.ts` imports `env`, opens one local SQLite repository (`createLocalRepository`, default `.data/raurus.sqlite`, exposing `.database` for Better Auth), creates local storage (`createLocalStorage`, default `.data/uploads`), and exports `raurus = createRaurus({ ... })`. The development console reset sender is enabled unless `NODE_ENV=production`.
- `app/%5Fraurus/[[...path]]/route.ts` exports `raurus.fetch` for `GET`/`POST`/`PUT`/`DELETE`, covering `/_raurus` and every nested path including `/_raurus/api/...`; `%5F` escapes the leading underscore required by Next/vinext private folders. `createRaurus` routes `/_raurus/api` to the content API and `/_raurus` to the admin surface (setup/login/forgot-reset/dashboard/session/logout).
- Root-level 404s render `app/not-found.tsx` inside `app/layout.tsx` (so the shared shell and provider still apply).
- First run: open `/_raurus`; the setup token is in `RAURUS_SETUP_TOKEN` or printed to the dev console. Password recovery uses `sendResetPassword`; `NODE_ENV=production` requires a real sender callback. Edits autosave drafts; `Publish` in the Drawer publishes the page snapshot when draft changes exist (otherwise disabled with “Nothing to publish yet”), `Dashboard` opens `/_raurus` in a new tab, and `Log out` in the Drawer menu ends the owner session; public reads render published snapshots only. Defaults live in code; edits are stored overrides; Publish promotes saved overrides. Draft concurrency stays last-write-wins.
- Scripts: `pnpm dev` (`vp dev --port 3001`), `pnpm build`, `pnpm start`.

## Verification

- Build with `pnpm --filter vinext-example build`; run `pnpm --filter vinext-example dev` for browser smoke tests. The generated route table includes `/_raurus/:path*` and `/`.

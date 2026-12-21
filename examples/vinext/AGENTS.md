# Vinext Example

`vinext` is a vinext App Router app on Vite+ demonstrating `@raurus/react` and the single `@raurus/server` entry. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- App Router lives in `app/` using vinext's Vite plugin without the Next.js or Turbopack CLI dependency.
- `app/layout.tsx` sets `<html className="dark">` (dark mode default), imports `@raurus/react/style.css` before `./globals.css` (which defines the class-based `dark` variant with `@custom-variant dark`), and mounts `RaurusPageProvider` around children so the page id comes from `usePathname()` (normalized `/` or `/about`; admin/API paths use defaults `/_raurus` and `/_raurus/api`). `app/page.tsx` renders native editable markup and uses light base + `dark:` utility pairs.
- `lib/env.ts` validates environment variables with `@t3-oss/env-core` and ArkType (`emptyStringAsUndefined: true`), including local path defaults, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` (minimum 32 characters), optional `RAURUS_SIGNING_SECRET`/`RAURUS_SETUP_TOKEN`, and `NODE_ENV`. Local config files are `.env` (gitignored) and `.env.example`.
- `vite.config.ts` marks `react-dom` in `serverExternalPackages` so server-rendered `@raurus/server` admin pages load the Node renderer instead of the `react-server` stub.
- `lib/raurus.ts` imports `env`, opens one local SQLite repository (`createLocalRepository`, default `.data/raurus.sqlite`, exposing `.database` for Better Auth), creates local storage (`createLocalStorage`, default `.data/uploads`), and exports `raurus = createRaurus({ ... })`. The development console reset sender is enabled unless `NODE_ENV=production`.
- `app/%5Fraurus/api/[[...path]]/route.ts` and `app/%5Fraurus/[[...path]]/route.ts` export `raurus.fetch` for all HTTP methods; `%5F` escapes the leading underscore required by Next/vinext private folders. `createRaurus` routes `/_raurus/api` to the content API and `/_raurus` to the admin surface (setup/login/forgot-reset/dashboard/session/logout).
- First run: open `/_raurus`; the setup token is in `RAURUS_SETUP_TOKEN` or printed to the dev console. Password recovery uses `sendResetPassword`; `NODE_ENV=production` requires a real sender callback. Saved Placeholders are live (last-write-wins).
- Scripts: `pnpm dev` (`vp dev --port 3001`), `pnpm build`, `pnpm start`.

## Verification

- Build with `pnpm --filter vinext-example build`; run `pnpm --filter vinext-example dev` for browser smoke tests. The generated route table includes `/_raurus/:path*`, `/_raurus/api/:path*`, and `/`.

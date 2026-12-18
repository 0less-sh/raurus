# Vinext Example

`vinext` is a vinext App Router app on Vite+ demonstrating `@raurus/react` components. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- App Router lives in `app/`. It uses vinext's Vite plugin without the Next.js or Turbopack CLI dependency.
- `app/layout.tsx` imports `@raurus/react/style.css` before `./globals.css`; page content is wrapped by `RaurusPageProvider` in `app/page.tsx` so Placeholders load before the Provider mounts.
- `app/page.tsx` uses `RaurusEditable` from `@raurus/react` around native HTML elements (`h1`/`p`/`img`/`a`) and `RaurusPageProvider` for page loading, session detection, debounced saves, image uploads, and the owner launcher (`pageId="home"`, `adminPath="/_raurus"`).
- `lib/raurus-server.ts` wires `@raurus/auth` (`createRaurusAuth`, `.data/raurus-auth.sqlite` or `RAURUS_AUTH_DATABASE_PATH`, `BETTER_AUTH_URL`/`BETTER_AUTH_SECRET`/`RAURUS_SETUP_TOKEN`), `@raurus/server/storage/local` (`createLocalStorage`, `.data/uploads`, `RAURUS_STORAGE_DIR`), and `@raurus/server/database/local` (`createLocalRepository`, `.data/raurus.sqlite`, `RAURUS_DATABASE_PATH`) into one backend singleton.
- `app/%5Fraurus/api/[[...path]]/route.ts` forwards content `GET`/`POST`/`PUT`/`DELETE` to the `@raurus/server` fetch handler at `/_raurus/api`; the server uses `auth.authorize` (`publicReads` allowed, mutations require the owner session).
- `app/%5Fraurus/[[...path]]/route.ts` exposes the built-in admin surface at the reserved `/_raurus` URL (`%5F` is required because Next treats `_`-prefixed folders as private): setup/login/dashboard/session/logout.
- First run: open `/_raurus`; the setup token is in `RAURUS_SETUP_TOKEN` or printed to the dev server console. Setup creates the owner, logs in, and redirects to `/_raurus/dashboard`; later visits go to `/_raurus/login` as needed.
- Owner flow: after login, non-admin pages show the floating `Edit page` launcher. Clicking it opens the Drawer; `X` flushes saves and exits Edit mode; `Dashboard` opens `/_raurus` in a new tab. Saved Placeholders are live (last-write-wins).
- Scripts: `vp dev --port 3001`, `vp build`, `vinext start`.

## Verification

- Build with `pnpm --filter vinext-example build`; run `pnpm --filter vinext-example dev` for browser smoke tests. The generated route table should include `/_raurus/:path*`, `/_raurus/api/:path*`, and `/`.

# Vinext Example

App Router example using [vinext](https://github.com/cloudflare/vinext) on Vite+ with `@raurus/vinext` (which re-exports the `@raurus/react` client API and stylesheet) and `@raurus/server`. `vinext` is installed directly here because it is a peer dependency of `@raurus/vinext`. Dark mode is the default (`<html className="dark">` with Tailwind's class-based `dark` variant).

The example ships six linked pages (`/`, `/features`, `/pricing`, `/guide`, `/about`, `/contact`) using a shared client-side `next/link` header rendered once from `app/layout.tsx`. Each page has its own page-local placeholders so multi-page navigation, editing, and dashboard page selection can be tried end to end.

## Backend

`lib/raurus.ts` composes one handler with `createRaurus` over a shared local SQLite database and local upload storage. `app/%5Fraurus/[[...path]]/route.ts` exports `raurus.fetch` for `GET`/`POST`/`PUT`/`DELETE`, covering `/_raurus` and `/_raurus/api/...`. `createRaurus` routes:

- `/_raurus/api` — content API (Scalar docs at `/_raurus/api/docs`, gated to the owner) with public reads and owner-only Placeholder/asset writes.
- `/_raurus` — built-in admin surface: setup, login, forgot/reset password, dashboard, session, and logout. `%5F` escapes the leading underscore required by vinext/Next private folders.

`lib/appenv.ts` validates configuration with `@t3-oss/env-core` and ArkType. Local state persists to `.data/raurus.sqlite` (content + auth tables) and `.data/uploads`. `vite.config.ts` marks `react-dom` in `serverExternalPackages` so server-rendered admin pages load the Node renderer. `proxy.ts` injects the browser pathname as `x-raurus-pathname`; `app/layout.tsx` is an async Server Component that loads the published snapshot through `@raurus/vinext/server` and passes it to `RaurusVinextProvider`. Client navigation refetches on the client because root layouts persist.

## Owner flow

- Open `/_raurus`. Fresh installs redirect to `/_raurus/setup`; enter the token from `RAURUS_SETUP_TOKEN` (or the dev console line when unset) to create the owner.
- Logged-out visits to `/_raurus` or `/_raurus/dashboard` redirect to `/_raurus/login`.
- **Forgot password?** sends a one-time reset link through `sendResetPassword`. Development logs the link; production requires a real sender callback.
- Signed-in owners see **Edit page** on normal pages. Clicking it enters Edit mode (loading draft content) and opens the compact, resizable Drawer, which positions automatically near the selected element (switch it to draggable to pin a position) and remembers its resized size across pages. Edits autosave as drafts; `X` flushes pending saves and exits Edit mode, `Publish` makes the draft snapshot public, **Dashboard** opens `/_raurus` in a new tab, and **Log out** in the Drawer menu asks for confirmation (`Confirm ?`) before ending the owner session. Public reads render published snapshots only; drafts stay unlisted until published. Defaults live in code; edits are stored overrides; Publish promotes saved overrides (and is disabled with “Nothing to publish yet” when no saved Draft changes differ from the Published page).
- The admin dashboard fetches pages and selected-page placeholders client-side with TanStack Query. Search placeholders by ID (stored in the dashboard URL as `?q=`, with `?page=` selecting the page), and edit text, image (URL and alt text), and link placeholders inline; changes save drafts until published.

## Scripts

- `pnpm dev` — Vite+ dev server on port 3001
- `pnpm build` — production build
- `pnpm start` — vinext production server

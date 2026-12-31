# Vinext Example

App Router example using [vinext](https://github.com/cloudflare/vinext) on Vite+ with `@raurus/vinext` (which re-exports the `@raurus/react` client API and stylesheet) and `@raurus/server`, deployed on Cloudflare Workers with D1 and R2 through `@cloudflare/vite-plugin` and `cf`. `vinext` is installed directly here because it is a peer dependency of `@raurus/vinext`. Dark mode is the default (`<html className="dark">` with Tailwind's class-based `dark` variant). The app owns its own **Site theme: Dark/Light** switcher in the header that toggles the `.dark` class and persists `app-theme` in `localStorage`; this is separate from Raurus UI theme switching (`data-raurus-theme`/`raurus.theme`) in the Drawer and Admin Dashboard.

The example ships six linked static pages (`/`, `/features`, `/pricing`, `/guide`, `/about`, `/contact`) plus a dynamic `/blog/[slug]` route under `app/[locale]`, using a shared client-side next-intl navigation `Link` header rendered once from `app/[locale]/layout.tsx`. Pages are localized with next-intl (`en` default, `/de/...` locale-prefixed paths such as `/de/features` and `/de/blog/hello-world`) and `@raurus/next-intl` Page paths; Raurus interface copy is English-only, and Page identity is locale-qualified (`/en/...`, `/de/...`) so each locale keeps independent drafts and published content. Each page has its own page-local placeholders so multi-page navigation, editing, and dashboard page selection can be tried end to end.

## Setup

- Copy `.env.example` to `.env` and replace the secrets. `.env` feeds local `cf dev` and can seed deployments with `cf deploy --secrets-file .env`.
- `cloudflare.config.ts` defines Worker `vinext-example` with the `vinext/server/fetch-handler` entrypoint, static assets routing (`ASSETS`), D1 `DB` (content and auth metadata), R2 `UPLOADS` (uploaded images), secrets `BETTER_AUTH_SECRET`, `RAURUS_SIGNING_SECRET`, and `RAURUS_SETUP_TOKEN`, plus `NODE_ENV` from the config mode. `@cloudflare/vite-plugin` runs the RSC and SSR environments in `workerd` for `cf dev`/`cf build`.

## Backend

`lib/raurus.ts` composes one handler with `createRaurus({ content: d1Repository(cloudflareEnv.DB), authDatabase: cloudflareEnv.DB, storage: r2BucketStorage({ bucket: cloudflareEnv.UPLOADS, signingSecret }), baseURL: (request) => new URL(request.url).origin, ... })`. The request-derived origin supports local dev, previews, `workers.dev`, and custom domains. `app/%5Fraurus/[[...path]]/route.ts` exports `raurus.fetch` for `GET`/`POST`/`PUT`/`DELETE`, covering `/_raurus` and `/_raurus/api/...`. `createRaurus` routes:

- `/_raurus/api` — content API (Scalar docs at `/_raurus/api/docs`, gated to the owner) with public reads and owner-only Placeholder/asset writes.
- `/_raurus` — built-in admin surface: setup, login, forgot/reset password, dashboard, session, and logout. `%5F` escapes the leading underscore required by vinext/Next private folders.

`lib/appenv.ts` validates the Cloudflare bindings with `@t3-oss/env-core` and Valibot. `vite.config.ts` registers `vinext()`, `cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } })`, `vinextWarningFilterPlugin()`, and maps server-rendered admin pages to React's edge renderer in the RSC/workerd environment so `@raurus/server` can render setup, login, and dashboard HTML. `proxy.ts` composes `createRaurusPathnameRequestHeaders` with next-intl middleware so the original browser pathname and locale survive next-intl's rewrite; `app/[locale]/layout.tsx` validates the locale, loads the published snapshot through `@raurus/vinext/server` using the request origin from the incoming headers plus `locale`/`pagePaths`, and passes it to `NextIntlClientProvider` and `ExampleRaurusProvider`. Client navigation refetches on the client because root layouts persist.

## Localization and dynamic routes

- next-intl routing lives in `i18n/routing.ts` (`locales: ["en", "de"]`, `defaultLocale: "en"`, `localePrefix: "as-needed"`, `localeCookie: false`) and `i18n/navigation.ts`; `i18n/request.ts` default-exports the async request config with `messages/en.json`/`messages/de.json` (flat underscore message keys for site content and navigation). `localeCookie: false` keeps unprefixed English URLs from redirecting back to German after an explicit locale switch via `pagePaths` links.
- `i18n/page-paths.ts` builds the locale-qualified Page path policy (`/en/...`, `/de/...` canonical route ids) with `@raurus/next-intl` (`createNextIntlRaurusPagePaths({ routing })`), and `components/raurus-provider.tsx` passes next-intl `useLocale()` and `pagePaths` to `RaurusVinextProvider`. The app installs the adapter package directly without declaring `@raurus/core`. `components/site-nav.tsx` uses next-intl navigation `Link`/`usePathname` and provides translated nav, locale switcher links, and the app-owned **Site theme: Dark/Light** button (`data-app-theme-toggle`, `.dark` on `<html>`, `localStorage["app-theme"]`), independent from the Raurus UI theme (`data-raurus-theme`, `localStorage["raurus.theme"]`); `proxy.ts` keeps `/_raurus` admin/API routes, `_next`, `favicon.ico`, and dotfiles unlocalized.
- Static pages live under `app/[locale]/` and use `getTranslations()`; `app/[locale]/blog/[slug]/page.tsx` + client `blog-article.tsx` provide the dynamic URL example, so `/blog/hello-world` and `/de/blog/hello-world` resolve to separate locale-qualified Pages with independent Draft and Published content. `app/[locale]/not-found.tsx` and `[...rest]` render localized 404s inside the locale layout.

## Owner flow

- Open `/_raurus`. Fresh installs redirect to `/_raurus/setup`; enter the token from `RAURUS_SETUP_TOKEN` to create the owner.
- Logged-out visits to `/_raurus` or `/_raurus/dashboard` redirect to `/_raurus/login`.
- **Forgot password?** sends a one-time reset link through `sendResetPassword`. Development logs the link; production requires a real sender callback.
- Signed-in owners see **Edit page** on normal pages. Clicking it — or double-clicking any editable field in view mode — enters Edit mode (loading draft content; double-click does not select or start editing and is ignored for visitors or when Edit mode is already on) and opens the compact, resizable Drawer, which positions automatically near the selected element (switch it to draggable to pin a position) and remembers its resized size across pages. The Drawer menu also includes a Raurus UI `Theme` switch independent from the app's Site theme, while the Dashboard header has the matching theme button. Edits autosave as drafts; `X` or Escape flushes pending saves and exits Edit mode (Escape closes an open Drawer menu first) while keeping the owner session, `Publish` makes the draft snapshot public, **Dashboard** opens `/_raurus` in a new tab, and **Log out** in the Drawer menu asks for confirmation (`Confirm ?`) before ending the owner session. Public reads render published snapshots only; drafts stay unlisted until published. Defaults live in code; edits are stored overrides; Publish promotes saved overrides (and is disabled with “Nothing to publish yet” when no saved Draft changes differ from the Published page).
- The admin dashboard fetches pages and selected-page placeholders client-side with TanStack Query. Search placeholders by ID (stored in the dashboard URL as `?q=`, with `?page=` selecting the page), and edit text, image (URL and alt text), and link placeholders inline; changes save drafts until published.

## Scripts

- `pnpm dev` — Cloudflare Vite dev server on port 3001 with local D1/R2 bindings
- `pnpm build` — production Build Output with `cf build`
- `pnpm preview` — preview the production build
- `pnpm deploy` — build and deploy with `cf deploy`
- `pnpm test` — Playwright + Vitest Node E2E suite against `cf dev` with isolated D1/R2 state, including localized dynamic `/blog/hello-world` ↔ `/de/blog/hello-world` routing, localized site content and nav, locale links, localized client navigation, and separate English/German Page drafts

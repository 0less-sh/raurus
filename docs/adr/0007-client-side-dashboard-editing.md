# Client-side dashboard editing

> Status: implemented 2026-12-26 (`@raurus/server`, private `@raurus/vite-custom-plugins`, examples). Supersedes the v1 **Dashboard** scope in [ADR-0003](0003-raurus-admin-surface.md) §5 and the server-rendered-only Dashboard presentation there. Amended 2026-12-30: the Dashboard header includes the Raurus UI theme switch (`data-raurus-dashboard-theme-toggle`, shared `raurus.theme` contract) per [ADR-0011](0011-separate-raurus-ui-theme.md); Admin copy remains English-only and separate from any app theme.

ADR-0003 built the **Admin surface** as server-rendered React JSX pages and scoped the v1 **Dashboard** to a **Page** list and **Placeholder** overview. Owners needed to search Placeholders by id and edit **Draft** content inline without leaving the Dashboard. Server-rendered forms would reload per change and duplicate mutation/error/cache logic; a separate published dashboard app would add another package, runtime dependency, and asset pipeline. This decision keeps auth pages server-rendered and makes only the Dashboard a client-side TanStack Query app served by the same admin handler.

## Considered Options

- **Server-rendered Dashboard forms with full-page reloads** — dropped. Inline editing and URL-synced search would need hand-written client behavior or full reloads per change.
- **Separate public dashboard SPA/package** — dropped. The Dashboard is part of the built-in Admin surface; an external app would add build, CSP, and caching surface without a separate consumer.
- **Self-contained Dashboard client bundled at build time with TanStack Query** — chosen.

## Decision

- **Setup**, login, password recovery, and other auth pages remain server-rendered React JSX. The Dashboard route renders a shell (`#raurus-dashboard-root` with admin path and account email) and loads `{adminPath}/dashboard.js` with `defer`; the script is public static JS with `no-store` and is included only on the Dashboard route.
- `dashboard.js` is a self-contained browser bundle built from `packages/server/src/auth/dashboard-client.tsx` at `vp pack` time through the private `@raurus/vite-custom-plugins` package (`?inline-bundle` virtual import) and embedded in the server package. React and TanStack Query are bundled; no CDN or external runtime script is required.
- The Dashboard reads and writes session-protected same-origin JSON endpoints:
  - `GET {adminPath}/dashboard/api/pages`
  - `GET {adminPath}/dashboard/api/pages/{pageId}/placeholders`
  - `PUT {adminPath}/dashboard/api/pages/{pageId}/placeholders/{placeholderId}`
- JSON endpoints require an **Owner** session, enforce the same-origin/trusted-origin guard on `PUT`, validate JSON with ArkType and the safe URL-scheme rules, and match the URL `placeholder_id`. Dashboard writes save **Draft** content; they do not **Publish**. A `401` client-side redirects to login while preserving the current Dashboard URL; unknown API paths/methods return JSON 404/405.
- TanStack Query `useQuery`/`useMutation` manages fetching, saving, cache updates, and Page list invalidation, with default focus/visibility refetch. Errors remain visible in the edit form.
- Placeholder id search is case-insensitive and stored in the `q` URL query; the selected Page is stored in `page`. Both sync with the History API (`replaceState` for search, `pushState` for Pages), and page links preserve `q`.
- Inline editors cover text (content HTML), image (URL, alt text, and preview), and link (text and link URL).
- The Dashboard header also renders the Raurus UI theme switch button (`data-raurus-dashboard-theme-toggle`, label `Theme: Dark` / `Theme: Light`) beside the View site link, using the shared `raurus.theme` contract from [ADR-0011](0011-separate-raurus-ui-theme.md).
- CSP allows same-origin API fetches (`connect-src 'self'`) and image previews (`img-src 'self' data: http: https:`) alongside the existing directives.
- Copy uses "Saved placeholders" and the mental model: defaults live in code; edits are saved overrides; Publish promotes saved overrides.

## Consequences

- Supersedes ADR-0003 §5's "Dashboard v1 contains only a page list and Placeholder overview" scope and the assumption that all Admin surface pages are server-rendered JSX; ADR-0003's admin namespace, identity, authorization, and route state machine remain.
- Building `@raurus/server` depends on the private `@raurus/vite-custom-plugins` package and bundles the Dashboard client at pack time; tests and builds must build the plugin first.
- The Dashboard JSON routes are an internal Admin surface API, distinct from the public content API; adding Dashboard operations means adding a protected endpoint, client query/mutation, and tests.
- Auth pages stay usable without the Dashboard bundle; the Dashboard requires same-origin `fetch` and allows images from `data:`, `http:`, and `https:` sources for previews.

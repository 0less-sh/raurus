# Raurus

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/) [![Tests](https://img.shields.io/github/actions/workflow/status/0less-sh/raurus/ci.yml?label=test)](https://github.com/0less-sh/raurus/actions/workflows/ci.yml)

Framework-agnostic visual editing library for React, Vue, and plain HTML sites. Let the site owner edit text, links, and images directly on the page, autosave drafts, and publish changes when ready. Browser editing can also run entirely in the browser with IndexedDB and no server.

Raurus ships web components at its core, React and Vue clients, Browser editing persistence with opt-in React and Vue bindings for no-server use, and adapters for TanStack Start and Vinext / Next App Router, plus i18n library adapters for Paraglide JS, next-intl, and i18next, and a fetch-first backend with built-in owner setup and admin dashboard.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/core` | Core Raurus package: framework-agnostic visual editing elements built with UI SDK Web Components plus shared framework runtime contracts, Placeholder validation (`@raurus/core/placeholders`), Page path and i18n locale contracts (`@raurus/core/page-paths`), browser pathname store (`@raurus/core/pathname`), and theme helpers (`@raurus/core/theme`) |
| `@raurus/react` | React 19 components, server-backed page hooks (`useRaurusPage`, `RaurusPageProvider`), and shared Page client binding for Raurus |
| `@raurus/vue` | Vue 3 components, server-backed page hooks (`useRaurusPage`, `RaurusPageProvider`), and shared Page client binding for Raurus |
| `@raurus/client` | Framework-neutral `PageStore` seam, HTTP content adapter, `createPageClient` page state machine, Page target resolution, and Page authorization errors for server-backed page clients |
| `@raurus/browser` | Browser editing Draft/Published page persistence and Browser assets in IndexedDB for no-server editing |
| `@raurus/browser-react` | Optional React Browser editing bindings (`useRaurusBrowser`, `RaurusBrowserProvider`) over `@raurus/browser` and `@raurus/react` |
| `@raurus/browser-vue` | Optional Vue 3 Browser editing bindings (`useRaurusBrowser`, `RaurusBrowserProvider`) over `@raurus/browser` and `@raurus/vue` |
| `@raurus/server` | Fetch-first backend for page content, asset uploads, and the owner admin surface |
| `@raurus/tstart-react` | TanStack Start server snapshot loader, provider, and client API re-exports |
| `@raurus/vinext` | Vinext / Next App Router server snapshot loader, provider, and client API re-exports |
| `@raurus/paraglide` | Paraglide JS adapter for Raurus Page paths: locale-qualified/shared/cookie Page ids with generated localized URL helpers |
| `@raurus/next-intl` | next-intl routing adapter for Raurus Page paths: locale prefixes, custom prefixes, and localized `pathnames` |
| `@raurus/i18next` | i18next adapter for Raurus Page paths: locale/prefix policy derived from an i18next instance with optional route hooks |

Apps using Paraglide JS, next-intl, or i18next install the matching `@raurus/*` adapter package for Page paths. Adapters depend on `@raurus/core` transitively and re-export the `RaurusPagePaths` contract types, so apps do not need to declare or import `@raurus/core` directly for dynamic paths and i18n; `@raurus/core` is still needed directly when an app renders its Web Components or stylesheet itself (for example plain HTML setups).

## Try it locally

Requires Node.js 24+ and pnpm 12+.

```sh
pnpm install
cp examples/vinext/.env.example examples/vinext/.env
pnpm --filter vinext-example dev
```

Open `/_raurus` to create the owner account, then use **Edit page** on any page (or double-click an editable field to enter edit mode; press Escape to exit while staying signed in). Raurus UI theme switching in the Drawer and Admin Dashboard is separate from each app's own **Site theme** switcher. For Browser editing with no server, run `pnpm --filter plain-html-no-server-example dev` (`http://localhost:3002/`), `pnpm --filter react-no-server-example dev` (`http://localhost:3004/`), or `pnpm --filter vue-no-server-example dev` (`http://localhost:3005/`). See the example apps in [`examples/vinext`](examples/vinext), [`examples/tstart`](examples/tstart), [`examples/tstart-cf`](examples/tstart-cf), [`examples/plain-html-no-server`](examples/plain-html-no-server), [`examples/react-no-server`](examples/react-no-server), and [`examples/vue-no-server`](examples/vue-no-server) for complete integrations.

## Documentation site

The public docs and landing page live in [`apps/docs`](apps/docs), built with Astro and Fumadocs. The landing page doubles as a live Raurus Browser editing demo — press **Edit page** to edit some copy; changes stay in your browser.

```sh
pnpm --filter @raurus/docs dev     # http://localhost:4321/raurus/
pnpm --filter @raurus/docs build   # static output in apps/docs/dist
```

The docs site is deployed to GitHub Pages at <https://0less-sh.github.io/raurus/> only when the release workflow publishes packages from a Changesets Version Packages merge.

## Development

```sh
pnpm check     # lint and format
pnpm typecheck # TypeScript checks
pnpm test      # run tests
pnpm build     # build all packages and the docs site
```

Read `CONTEXT.md` for domain language and [`docs/`](docs) for architecture decisions and research. Future recommendations live in [`docs/roadmap.md`](docs/roadmap.md), and framework/meta-framework integration tracking lives in [`docs/integrations/`](docs/integrations/README.md).

## Contributing

Issues and pull requests are welcome on [GitHub](https://github.com/0less-sh/raurus).

- Open an issue to discuss bugs or larger changes before starting work.
- Keep changes consistent with the existing code style; run `pnpm check`, `pnpm typecheck`, and `pnpm test` before opening a PR.
- Add a changeset (`pnpm changeset`) for user-facing changes to published packages.

## License

[MIT](LICENSE.md) © 2026 Muhammad Rayhan Hamada Budiman

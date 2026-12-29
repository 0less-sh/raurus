---
"@raurus/core": minor
"@raurus/react": minor
"@raurus/browser": minor
"@raurus/browser-react": minor
"@raurus/server": minor
"@raurus/vinext": minor
"@raurus/tstart-react": minor
---

Add dynamic **Page** path and identity contracts to the core package, keeping Raurus interface copy English-only:

- Rename `@raurus/core-ui` to `@raurus/core` so it owns all core concerns, not only UI: framework-agnostic visual editing Web Components plus pure isomorphic Page path and i18n locale contracts. Add `RaurusPagePaths` (`resolvePageId`/`resolveHref`), one shared `normalizePageId`, basePath/rewrite helpers, and concrete-path, locale-qualified, shared-locale, and cookie-locale path factories in the pure `@raurus/core/page-paths` subpath (also re-exported from the root entry). Locale-policy factories accept library-agnostic `deLocalizePath`/`localizePath` hooks so separate i18n adapter packages (`@raurus/paraglide`, `@raurus/next-intl`, `@raurus/i18next`, shipped in a separate changeset) can integrate their libraries without adding dependencies to Raurus core packages. Raurus never detects locales or redirects; apps pass resolved locale/path inputs. Raurus's own interface copy stays English-only; no UI-copy translator, message catalog, or Admin locale option is added.
- `@raurus/react`: `useRaurusPage`/`RaurusPageProvider` accept `pagePaths` and `locale`; resolve localized/rewritten/basePath Page ids through `RaurusPagePaths`, preserve content on locale switches resolving to the same Page id, re-export the path helpers/types from `@raurus/core/page-paths`, and delegate `normalizePathname` to `normalizePageId`.
- `@raurus/browser` / `@raurus/browser-react`: controller/connect/hook/provider options accept `pagePaths` and `locale`; resolved Page ids key IndexedDB records; re-export path helpers/types from `@raurus/core/page-paths`; Browser Drawer copy stays English-only.
- `@raurus/server`: import pure path contracts from `@raurus/core/page-paths`; `normalizePageId` delegates there; re-export Page path helpers/types; `RaurusAuthOptions`/`RaurusOptions` gain `viewSiteHref` (string or per-request resolver) for the Dashboard "View site" link while Admin/content API paths and interface copy stay English-only and unlocalized. `getPageSnapshot(request, pageId)` keeps its two-argument contract.
- `@raurus/vinext` / `@raurus/tstart-react`: server loaders and client providers accept `pagePaths` and `locale`, resolve public/browser-facing paths (Vinext `x-raurus-pathname`; TanStack Start `location.publicHref`) through the contract, re-export `@raurus/core/page-paths` helpers/types, and keep snapshot freshness checks on resolved Page ids.
- Examples: add dynamic URL navigation to `plain-html-no-server`/`react-no-server` showing isolated per-pathname Browser content; integrate Paraglide JS (`en`/`de` localized `urlPatterns`, `paraglideMiddleware` server entry, router rewrites, locale-qualified Page ids, and dynamic `/blog/$slug`) in `tstart`/`tstart-cf`; integrate next-intl (`app/[locale]`, composed proxy with original pathname header, request config, locale-qualified Page ids, and dynamic `/blog/[slug]`) in `vinext`, with E2E coverage for localized dynamic routing, localized app content/navigation, locale navigation, and separate English/German Page drafts. Raurus controls, Admin pages, and Dashboard remain English-only in all examples.
- Docs: add ADR-0010, update roadmap, integrations, package READMEs/AGENTS files, and the research note status. Page id migration for changing basePath/locale policy remains a follow-up.

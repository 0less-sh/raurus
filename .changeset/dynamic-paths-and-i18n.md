---
"@raurus/shared": minor
"@raurus/core-ui": minor
"@raurus/react": minor
"@raurus/browser": minor
"@raurus/browser-react": minor
"@raurus/server": minor
"@raurus/vinext": minor
"@raurus/tstart-react": minor
---

Add shared dynamic Page path and i18n UI-copy contracts per ADR-0010:

- Add `@raurus/shared` with `RaurusPagePaths` (`resolvePageId`/`resolveHref`), one shared `normalizePageId`, basePath/rewrite helpers, concrete-path default plus locale-qualified, shared-locale, and cookie-locale path factories, and stable `raurus.*` UI message keys with `RaurusTranslator`, `createRaurusTranslator`, interpolation, and the English fallback catalog. Raurus never detects locales or redirects; apps pass resolved locale/path inputs.
- `@raurus/core-ui`: accept `locale` and `translator` options/state; Launcher/Drawer labels, controls, statuses, errors, forms, and default/server/browser Drawer hints use the translator with English fallbacks and re-sync on change. Add exported shared translator/message helpers.
- `@raurus/react`: `useRaurusPage`/`RaurusPageProvider` accept `pagePaths`, `locale`, and `translator`; resolve localized/rewritten/basePath Page ids through `RaurusPagePaths`, forward UI copy options, preserve content on locale switches resolving to the same Page id, and add optional snapshot `locale`.
- `@raurus/browser` / `@raurus/browser-react`: controller/connect/hook/provider options accept `pagePaths`, `locale`, and `translator`; resolved Page ids key IndexedDB records and translated Browser Drawer copy/hints apply in both DOM and React bindings.
- `@raurus/server`: `getPageSnapshot(request, pageId, { locale? })` optionally attaches adapter-resolved `locale`; `RaurusAuthOptions`/`RaurusOptions` gain `translator`, `getTranslator`, `viewSiteHref` (string or per-request resolver), and `adminLocale`. Admin auth pages use translated labels; Dashboard shells pass localized messages and the configured View site target to the prebuilt Dashboard client without bundling an i18n runtime. Admin/content API paths stay fixed and unlocalized.
- `@raurus/vinext` / `@raurus/tstart-react`: server loaders and client providers accept `pagePaths` and `locale`, forward locale to snapshots, resolve public/browser-facing paths (Vinext `x-raurus-pathname`; TanStack Start `location.publicHref`) through the shared contract, and keep snapshot freshness checks on resolved Page ids.
- Examples: add dynamic URL navigation to `plain-html-no-server`/`react-no-server` showing isolated per-pathname Browser content; integrate Paraglide JS (`en`/`de` localized `urlPatterns`, `paraglideMiddleware` server entry, router rewrites, locale-qualified Page ids, translated Raurus UI copy, and dynamic `/blog/$slug`) in `tstart`/`tstart-cf`; integrate next-intl (`app/[locale]`, composed proxy with original pathname header, request config, locale-qualified Page ids, translated Raurus UI copy, and dynamic `/blog/[slug]`) in `vinext`, with E2E coverage for localized dynamic routing, translated controls, locale navigation, and separate English/German Page drafts.
- Docs: add ADR-0010, update roadmap, integrations, package READMEs/AGENTS files, and the research note status. Page id migration for changing basePath/locale policy remains a follow-up.

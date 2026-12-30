# @raurus/docs

Fumadocs documentation site built with Astro and deployed statically to GitHub Pages. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `content/docs/` holds MDX pages and `meta.json` navigation; `content/docs/integrations/` has one page per integration (`plain-html.mdx`, `react.mdx`, `vinext.mdx`, `tanstack-start.mdx`, `page-paths.mdx`, `paraglide.mdx`, `next-intl.mdx`, `i18next.mdx`) grouped into framework/meta-framework and i18n sections by separators in `integrations/meta.json`.
- There is no generated API reference yet. Keep package API docs out until a Fumadocs-native approach is chosen; do not add a standalone source-scanning generator.
- `src/lib/shared.ts` owns `appName`, base path helpers (`withBasePath`, `stripBasePath`, `absoluteUrl`), site URLs, GitHub config, and OG image URLs. All internal links and generated metadata must respect `basePath` (`/raurus` by default; overridden by `PUBLIC_BASE_PATH`).
- `src/lib/seo.ts` builds JSON-LD (`WebSite`/`SoftwareSourceCode` on home, `TechArticle`/`BreadcrumbList` on docs pages). `src/layouts/layout.astro` emits title/description/canonical, Open Graph/Twitter tags, JSON-LD, Markdown alternates, font preloads, and the early theme script that defaults to dark and reads `localStorage["theme"]`.
- `src/components/provider.tsx` configures Fumadocs `RootProvider` with `defaultTheme: "dark"`, `enableSystem: false`, and the base-path-aware `FrameworkLink`. Keep the docs site light/dark switch working through `next-themes` (`theme` key).
- Landing page: `src/components/home-page.tsx` (Raurus wordmark lettering, purple cover/tabs, setup paths, architecture strip) inside `src/components/home.tsx`; keep it lightweight (SVG/CSS only, no large images) and respect `prefers-reduced-motion`.
- Styling: `src/styles/global.css` imports Tailwind and Fumadocs UI presets; `src/styles/theme.css` defines the purple `--color-fd-*` palette, Archivo/Martian Mono fonts, and Raurus UI accents. Keep default dark as the first-paint theme.
- Routes: `src/pages/docs/[...slug].astro` renders docs via the `Docs` island; `src/pages/[...path].ts` serves `docsLlms` files (`llms.txt`, `llms-full.txt`, `*.md`); `src/pages/llm.txt.ts` mirrors `llms.txt`; `src/pages/api/search.ts` emits the static search index; `src/pages/sitemap.xml.ts` and `robots.txt.ts` cover crawlers; `src/pages/og/**/image.webp.ts` generate Takumi OG images with purple colors. `astro.config.mjs` sets Fumadocs `includeProcessedMarkdown: { output: "string" }` so `page.data.getText("processed")` returns full static Markdown to the LLM endpoints; without `output: "string"` those page `.md` files are empty.
- `src/pages/index.astro` hosts the landing page; `/docs` is the Fumadocs index from `content/docs/index.mdx`. The docs content lives at `/raurus/docs/` on GitHub Pages.
- Docs currently describe the latest source on the branch (unreleased changes included). The version note appears on the home card and `/docs` index; per-package-version docs are a planned enhancement tracked in `docs/roadmap.md` and `apps/docs/README.md`. When adding versioned docs, use a Fumadocs-native approach and root folders or route trees.

## Verification

- Build with `pnpm --filter @raurus/docs build`, dev with `pnpm --filter @raurus/docs dev`, typecheck with `pnpm --filter @raurus/docs typecheck`.
- CI runs root `vp run -r --cache build` (including docs) and `vp check`; `.github/workflows/release.yml` builds and deploys docs to GitHub Pages only when `needs.release.outputs.published == 'true'` from Changesets. No separate push-based docs workflow.
- Smoke-check generated output in `apps/docs/dist`: homepage `/raurus/`, docs `/raurus/docs/`, `sitemap.xml`, `robots.txt`, `llms.txt`, `llm.txt`, `llms-full.txt`, static search `api/search`, and OG images. Ensure links include the `/raurus` base path and that the dark theme is active by default.

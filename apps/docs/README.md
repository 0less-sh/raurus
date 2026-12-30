# @raurus/docs

Fumadocs documentation and landing site for Raurus, built with Astro and static output for GitHub Pages.

## Development

From the repository root:

```bash
pnpm install
pnpm --filter @raurus/docs dev
```

Open [http://localhost:4321/raurus/](http://localhost:4321/raurus/) for the landing page and [http://localhost:4321/raurus/docs/](http://localhost:4321/raurus/docs/) for the docs.

The site defaults to a `/raurus` base path for GitHub Pages. Override it with `PUBLIC_BASE_PATH` (use an empty value for a domain at the site root) and `PUBLIC_SITE_URL`.

## Build and deploy

```bash
pnpm --filter @raurus/docs build
```

The static site is written to `apps/docs/dist`. The release workflow builds and deploys it to GitHub Pages **only when Changesets publishes at least one package** from a Version Packages merge. Enable GitHub Pages with **Source: GitHub Actions** in repository settings before the first release.

## Content

- User-facing guides live in `content/docs/`; navigation order is in `content/docs/meta.json`.
- `content/docs/integrations/` has one page per integration, grouped in the sidebar by framework/meta-framework and i18n separators. The i18n section starts with the shared `page-paths.mdx` contract page.
- The landing page is in `src/components/home-page.tsx`; brand colors, fonts, and landing background live in `src/styles/`. The landing copy is also a live Raurus demo: `src/components/landing-editor.tsx` loads browser editing after the page is idle, keeps edits in IndexedDB per browser (`raurus-docs` database, Page `/`), and exposes stable `home-*` Placeholder ids on headings, copy, steps, and the footer note.
- SEO metadata, JSON-LD, Markdown alternates, sitemap, robots, LLMs files, and OG images are wired through `src/layouts/layout.astro` and `src/pages/`.

## Future enhancement: per-package-version docs

The docs currently describe the latest source on the branch, including unreleased changes. There is intentionally no generated API reference yet; revisit package API docs with an approach that works natively with Fumadocs, then add per-package-version documentation and a version selector. Tracked in `docs/roadmap.md`.

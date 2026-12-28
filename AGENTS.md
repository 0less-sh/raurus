# Raurus Monorepo

Raurus is a TypeScript monorepo for a framework-agnostic visual editing library on UI SDK Web Components. `@raurus/core-ui` renders editable HTML elements backed by page-local placeholder metadata; `examples/plain-html-no-server` and `examples/react-no-server` demonstrate Browser editing (browser storage, no server or framework backend), while `examples/vinext`, `examples/tstart`, and `examples/tstart-cf` demonstrate server-backed framework integrations. Shared conventions live here; package and example `AGENTS.md` files hold local context only and reference this file.

## Commands

- Install: `pnpm install` (runs `vp config` via `prepare` to install git hooks).
- Root scripts: `pnpm build`, `pnpm test`, `pnpm typecheck`, `pnpm check`, `pnpm fix`.
- Target one package: `pnpm --filter @raurus/<name> <script>` or `pnpm exec vp -C packages/<name> <command>`.
- Pre-commit hook `.vite-hooks/pre-commit` runs `vp staged` (`vp check --fix` on staged files).
- Use `pnpm` and Vite+ (`vp test`, `vp pack`, `vp check`, `vp run`); scripts use `pnpm run`. Do not add standalone `turbo`, `tsdown`, `vitest`, `oxlint`, `oxfmt`, `eslint`, `prettier`, or `biome` dependencies.

## Standards

- Workspaces, catalogs, overrides, and build approvals live in `pnpm-workspace.yaml`; workspace dependencies use `workspace:*`; shared versions use `catalog:`. Storybook packages use the named `catalog:typescript6` for the TypeScript 6 compiler API while `@typescript/native` keeps `tsc` on the default-catalog TypeScript 7.
- Lint and format come from Ultracite via root `vite.config.ts` (`ultracite/oxfmt`, `ultracite/oxlint/{core,react,tanstack,vitest,astro,next,storybook,drizzle,playwright,anti-slop,landmines}`). `@interfere/landmines` is a root dev dependency paired with `ultracite`; keep `ultracite` and `@interfere/landmines` versions aligned because the landmines preset must match the plugin's export layout. Prefer fixing landmines/anti-slop findings in code: remove explicit return types and pin contracts with `satisfies` or typed variables, use named type-predicate helpers for runtime checks, and avoid new lint-disable comments. Keep overrides at root unless a rule cannot express package needs; ignored paths live there (no `oxcignore.json`). `oxlint` and `oxfmt` resolve through `publicHoistPattern`.
- TypeScript extends `@tsconfig/strictest`; keep compiler options local per package.
- Package names follow `@raurus/<name>` and packages use ESM (`"type": "module"`).
- Package builds use the `pack` block in each package's `vite.config.ts` via `vp pack`; artifacts go to `dist/`.
- ArkType definitions are precompiled with `@ark/aot` (`catalog:` entry matching the `arktype` version). Apps and tests run `precompile.vite()`; published packages that define Types opt in with `"ark": { "aot": true }` and declare `arktype` as a peer dependency instead of precompiling their own build. Example apps set `"precompile": { "prune": false }` in `ark.json` because whole-program pruning is prohibitively slow over the bundled `@raurus/server` dependency.
- Keep constants scoped to the folder or module that owns them (for example `src/raurus/constants.ts`, `src/auth/constants.ts`, or directly in the owning module when only that module needs them); do not create a package-global `src/constants.ts`. Define string-literal sets as an `as const` enum object (`FOO_ENUM`), derive the literal union type from the enum values, and build the list from the enum values with `as const satisfies readonly Foo[]`; use `*_ENUM` members directly instead of aliasing individual enum values. Export user-facing constants from the package entry.
- Use Changesets (`pnpm changeset`) for feature or breaking changes. Releases are automated by `.github/workflows/release.yml`: merging a Version Packages PR publishes public `@raurus/*` packages via npm trusted publishing (`id-token: write`, no `NPM_TOKEN`). Configure a trusted publisher for `release.yml` on each package's npmjs.com settings; the package must exist on npm first. Workspace-only tooling packages set `"private": true` and are never published or versioned by Changesets.
- Agent skills live globally under `~/.agents/skills`; do not vendor them.
- Tests import Vitest APIs from `vite-plus/test` and browser providers from `vite-plus/test/browser-*`, never `vitest`. Example E2E tests run in Vitest Node against a dev server using Playwright from `@raurus/e2e`; run them through each example's `test` script and keep server/browser/storage lifecycles isolated per suite and per test. Use real implementations and observable signals (deferred promises, `MutationObserver`, fake timers) instead of module mocks, fixed sleeps, or clock-deadline polling, and add `// SAFETY: ...` before assertions whose invariant is checked by the surrounding validation.

## Workspace

- `packages/shared/` — `@raurus/shared`, pure isomorphic Page path contracts/factories (`RaurusPagePaths`, `normalizePageId`) and Raurus UI copy i18n contracts/catalog (`RaurusTranslator`, `raurus.*` keys) shared by all packages (`packages/shared/AGENTS.md`).
- `packages/core-ui/` — `@raurus/core-ui`, framework-agnostic UI SDK Web Components; no React imports or dependencies (`packages/core-ui/AGENTS.md`).
- `packages/react/` — `@raurus/react`, React 19 components and server-backed page hooks derived from the `@raurus/core-ui` primitive with `@ui-sdk/react/primitive`, plus Storybook (`packages/react/AGENTS.md`).
- `packages/browser/` — `@raurus/browser`, Browser editing Draft/Published page persistence using IndexedDB and object-URL Browser assets, headless controller plus `<raurus-provider>` wiring with `connectBrowserRaurus` (`packages/browser/AGENTS.md`).
- `packages/browser-react/` — `@raurus/browser-react`, optional React 19 Browser editing bindings (`useRaurusBrowser`, `RaurusBrowserProvider`) composing `@raurus/browser` with `@raurus/react` (`packages/browser-react/AGENTS.md`).
- `packages/server/` — `@raurus/server`, fetch-first backend with object storage/content adapters, integrated Better Auth owner setup/admin surface, and the `createRaurus` entry (`packages/server/AGENTS.md`).
- `packages/tstart-react/` — `@raurus/tstart-react`, TanStack Start (React) server snapshot loader, provider wiring, and `@raurus/react` client API re-exports (`packages/tstart-react/AGENTS.md`).
- `packages/vinext/` — `@raurus/vinext`, Vinext / Next App Router server snapshot loader, pathname middleware helper, provider wiring, and `@raurus/react` client API re-exports (`packages/vinext/AGENTS.md`).
- `packages/vite-custom-plugins/` — `@raurus/vite-custom-plugins`, private internal Vite build plugins for raw CSS pack imports, inline client bundles, and vinext warning filtering (`packages/vite-custom-plugins/AGENTS.md`).
- `packages/e2e/` — `@raurus/e2e`, private internal Playwright + Vitest E2E harness, shared fixtures, and Raurus UI/Auth helpers for example tests (`packages/e2e/AGENTS.md`).
- `examples/vinext/` — vinext App Router integration on Vite+ deployed on Cloudflare Workers with `@cloudflare/vite-plugin`, D1, R2, next-intl locale routing (`app/[locale]`), and dynamic `/blog/[slug]` route (`examples/vinext/AGENTS.md`).
- `examples/tstart/` — TanStack Start + React integration on Vite+ with Paraglide JS locale routing and dynamic `/blog/$slug` route (`examples/tstart/AGENTS.md`).
- `examples/tstart-cf/` — TanStack Start on Cloudflare Workers with D1/R2 bindings, Paraglide JS locale routing, dynamic `/blog/$slug` route, and custom `src/server.ts` middleware entrypoint (`examples/tstart-cf/AGENTS.md`).
- `examples/plain-html-no-server/` — plain HTML + `@raurus/core-ui` + `@raurus/browser` with dynamic URL nav, Browser editing IndexedDB Draft/Published page persistence, and Browser assets, no server (`examples/plain-html-no-server/AGENTS.md`).
- `examples/react-no-server/` — Vite+ React 19 + `@raurus/react` + `@raurus/browser-react` + `@raurus/browser` with dynamic URL nav, Browser editing IndexedDB Draft/Published page persistence, and Browser assets, no server (`examples/react-no-server/AGENTS.md`).
- `docs/agents/` — issue tracker, triage, and domain workflow docs; `CONTEXT.md` — domain language.

## Agent Docs

- Issues and triage: `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` (canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`).
- Domain language and workflow: `CONTEXT.md` and `docs/agents/domain.md`.
- Roadmap planning: `docs/roadmap.md` is a dependency-ordered todo list. When adding future recommendations, do not blindly insert or append them; evaluate where they fit against the existing group order and prerequisites, then regroup or reorder as needed.
- Integration tracking: all framework and meta-framework integration tracking lives in dedicated files under `docs/integrations/<framework-or-meta-framework>.md` (see `docs/integrations/README.md`). There is no central support matrix; update the relevant integration file when packages, examples, capabilities, or follow-ups change. Existing integration markdown files are the templates for future to-be-supported integrations; only add files for integrations that exist or are actively being added.
- When changing a package or example, update its `AGENTS.md` with new local conventions or dependencies; verify root and affected `AGENTS.md` files are current before finishing.

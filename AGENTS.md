# Raurus Monorepo

Raurus is a TypeScript monorepo for a framework-agnostic visual editing library on UI SDK Web Components. `@raurus/core-ui` renders editable HTML elements backed by page-local placeholder metadata; `examples/vinext` and `examples/tanstack-start` demonstrate framework integrations. Shared conventions live here; package and example `AGENTS.md` files hold local context only and reference this file.

## Commands

- Install: `pnpm install` (runs `vp config` via `prepare` to install git hooks).
- Root scripts: `pnpm build`, `pnpm test`, `pnpm typecheck`, `pnpm check`, `pnpm fix`.
- Target one package: `pnpm --filter @raurus/<name> <script>` or `pnpm exec vp -C packages/<name> <command>`.
- Pre-commit hook `.vite-hooks/pre-commit` runs `vp staged` (`vp check --fix` on staged files).
- Use `pnpm` and Vite+ (`vp test`, `vp pack`, `vp check`, `vp run`); scripts use `pnpm run`. Do not add standalone `turbo`, `tsdown`, `vitest`, `oxlint`, `oxfmt`, `eslint`, `prettier`, or `biome` dependencies.

## Standards

- Workspaces, catalogs, overrides, and build approvals live in `pnpm-workspace.yaml`; workspace dependencies use `workspace:*`; shared versions use `catalog:`.
- Lint and format come from Ultracite via root `vite.config.ts` (`ultracite/oxfmt`, `ultracite/oxlint/{core,react,vitest}`). Keep overrides at root unless a rule cannot express package needs; ignored paths live there (no `oxcignore.json`). `oxlint` and `oxfmt` resolve through `publicHoistPattern`.
- TypeScript extends `@tsconfig/strictest`; keep compiler options local per package.
- Package names follow `@raurus/<name>` and packages use ESM (`"type": "module"`).
- Publishable packages build with the `pack` block in their `vite.config.ts` via `vp pack`; artifacts go to `dist/`. Internal source packages (`packages/core-ui`) are consumed directly and need no build step.
- Use Changesets (`pnpm changeset`) for feature or breaking changes. Releases are automated by `.github/workflows/release.yml`: merging a Version Packages PR publishes public packages such as `@raurus/react` (requires the `NPM_TOKEN` secret; otherwise the workflow only versions). Private packages are skipped.
- Agent skills live globally under `~/.agents/skills`; do not vendor them.
- Tests import Vitest APIs from `vite-plus/test` and browser providers from `vite-plus/test/browser-*`, never `vitest`.

## Workspace

- `packages/core-ui/` — `@raurus/core-ui`, internal private source-only framework-agnostic UI SDK Web Components consumed by other packages; no React imports or dependencies (`packages/core-ui/AGENTS.md`).
- `packages/react/` — `@raurus/react`, published React 19 components derived from the internal `@raurus/core-ui` primitive with `@ui-sdk/react/primitive`, bundling core-ui source/styles, and Storybook (`packages/react/AGENTS.md`).
- `examples/vinext/` — vinext App Router integration on Vite+ (`examples/vinext/AGENTS.md`).
- `examples/tanstack-start/` — TanStack Start + React integration on Vite+ (`examples/tanstack-start/AGENTS.md`).
- `docs/agents/` — issue tracker, triage, and domain workflow docs; `CONTEXT.md` — domain language.

## Agent Docs

- Issues and triage: `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` (canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`).
- Domain language and workflow: `CONTEXT.md` and `docs/agents/domain.md`.
- When changing a package or example, update its `AGENTS.md` with new local conventions or dependencies; verify root and affected `AGENTS.md` files are current before finishing.

# Raurus Monorepo

## Project Context

Raurus is a TypeScript monorepo building a framework-agnostic visual editing library on UI SDK Web Components. `@raurus/core-ui` renders editable HTML elements that read and write placeholder metadata; consumers wire it to their own runtime and can use it from any framework. The project is managed with pnpm workspaces and the Vite+ toolchain, and its lint/format rules come from Ultracite.

## Workspace Structure

```
raurus/
├── examples/
│   └── next-example/          # Next.js 16 + React 19 + Tailwind CSS v4 app integrating @raurus/core-ui Web Components
├── packages/
│   └── core-ui/              # @raurus/core-ui — framework-agnostic visual editing Web Components
├── docs/agents/              # Agent workflow docs (issue tracker, triage labels, domain docs)
├── CONTEXT.md                # Domain language
├── pnpm-workspace.yaml       # Workspace packages, catalogs, overrides, build approvals
├── vite.config.ts            # Vite+ lint, format, and staged-check config
└── package.json              # Root scripts (pnpm@12.29.0)
```

## Tooling

| Tool | Purpose |
| --- | --- |
| **Vite+** | Unified toolchain: dev/build, tests, lint (Oxlint), format (Oxfmt), packaging (`vp pack`), task runner |
| **Ultracite** | Lint and format presets consumed by the root `vite.config.ts` (`ultracite/oxlint/*`, `ultracite/oxfmt`) |
| **pnpm** | Package manager, workspaces, catalogs, overrides, and dependency build approvals |
| **TypeScript 6** | Type checking with `@tsconfig/strictest` as baseline |
| **@changesets/cli** | Versioning and changelog management |

## Standards

- Use pnpm as the package manager — all scripts use `pnpm run`, not `npm`, `yarn`, or `bun`
- Use Vite+ for tooling — `vp test`, `vp pack`, `vp check`, and `vp run`; do not add standalone `turbo`, `tsdown`, `vitest`, `oxlint`, `oxfmt`, `eslint`, `prettier`, or `biome` dependencies
- `@raurus/core-ui` is framework-agnostic and must not depend on React; it uses `@ui-sdk/core` behaviors and `@ui-sdk/web` custom elements
- Lint and format rules come from Ultracite: the root `vite.config.ts` spreads `ultracite/oxfmt` into `fmt` and extends `ultracite/oxlint/{core,react,vitest}` in `lint`. Do not restate preset rules per package; add a package-level override only for rules the presets cannot express
- `oxlint` and `oxfmt` are resolved from `vite-plus` through the `publicHoistPattern` entries in `pnpm-workspace.yaml`, so the presets' `oxlint`/`oxfmt` imports always match the toolchain
- Ignored paths for linting and formatting are defined in the root `vite.config.ts`; there is no `oxcignore.json`
- Package builds are configured in each package's `tsdown.config.ts` and executed through `vp pack` from its `vite.config.ts`
- Shared dependency versions live in the `catalog` section of `pnpm-workspace.yaml`; workspace overrides live in the same file
- All packages output build artifacts to `dist/`
- Extend `@tsconfig/strictest` in every package's `tsconfig.json`; keep package-specific compiler options (`jsx`, `lib`, `types`, `paths`, `include`) local
- Every package-level AGENTS.md references this root AGENTS.md
- **When a task touches one or more packages or examples, update the relevant `packages/<name>/AGENTS.md` or `examples/<name>/AGENTS.md`** to reflect any new conventions, patterns, dependencies, or architectural decisions introduced by the change
- **At the end of every task, verify `AGENTS.md` files are current** — check that root and any affected package-level or example-level AGENTS.md files accurately reflect the current codebase. If stale, update them before considering the task complete

## Workflow

- Install dependencies with `pnpm install` (runs `vp config` via `prepare` to install git hooks)
- Run `pnpm build` at the root to build all packages with cached `vp run` tasks
- Run `pnpm test` at the root to test all packages
- Run `pnpm typecheck` at the root to type-check all packages
- Use `pnpm check` for format, lint, and type checks; use `pnpm fix` for auto-fixes
- Target one package with `pnpm --filter @raurus/<name> <script>` or `pnpm exec vp -C packages/<name> <command>`
- Use Changesets (`pnpm changeset`) before committing feature or breaking changes
- The pre-commit hook at `.vite-hooks/pre-commit` runs `vp staged` (`vp check --fix` on staged files)

## Conventions

- Package names follow the `@raurus/<name>` pattern
- Packages use ESM (`"type": "module"`) exclusively
- Tests import Vitest APIs from `vite-plus/test` (and browser providers from `vite-plus/test/browser-*`), not from `vitest`
- Each package documents its own conventions in `packages/<name>/AGENTS.md`; examples document theirs in `examples/<name>/AGENTS.md`
- Agent skills are installed globally under `~/.agents/skills`; this repository does not vendor them
- Domain language lives in `CONTEXT.md`

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context — `CONTEXT.md` at repo root. See `docs/agents/domain.md`.

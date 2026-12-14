# Raurus Monorepo

## Project Context

Raurus is a TypeScript monorepo building a modular, contract-first web application framework. The project is managed with pnpm workspaces and the Vite+ toolchain.

## Workspace Structure

```
raurus/
├── examples/
│   └── next-example/          # next-example — Next.js 16 + React 19 + Tailwind CSS v4 app integrating @raurus/react
├── packages/
│   ├── server/              # @raurus/server — oRPC runtime with built-in adapters and core domain types
│   ├── client/              # @raurus/client — Typed RPC client (RPCLink + createORPCClient) for the Raurus API
│   ├── contract/            # @raurus/contract — Shared oRPC contracts (Valibot schemas + procedure definitions)
│   ├── react/               # @raurus/react — React 19 visual editing component library (provider, hooks, editable components)
│   ├── tsconfig/            # @raurus/tsconfig — shared TypeScript base configuration
│   └── next/                # Reserved (currently empty)
├── apps/                    # Reserved for future app packages (currently empty)
├── oxcignore.json           # Shared lint/format ignore patterns
├── pnpm-workspace.yaml      # Workspace packages, catalogs, overrides, build approvals
├── vite.config.ts           # Vite+ lint, format, and staged-check config
└── package.json             # Root scripts (pnpm@12.29.0)
```

## Tooling

| Tool                | Purpose                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| **Vite+**           | Unified toolchain: dev/build, tests, lint (Oxlint), format (Oxfmt), packaging (`vp pack`), task runner |
| **pnpm**            | Package manager, workspaces, catalogs, overrides, and dependency build approvals                       |
| **TypeScript 6**    | Type checking with `@tsconfig/strictest` as baseline                                                   |
| **@changesets/cli** | Versioning and changelog management                                                                    |

## Standards

- Use pnpm as the package manager — all scripts use `pnpm run`, not `npm`, `yarn`, or `bun`
- Use Vite+ for tooling — `vp test`, `vp pack`, `vp check`, and `vp run`; do not add standalone `turbo`, `tsdown`, `vitest`, `oxlint`, or `oxfmt` dependencies
- Package builds are configured in each package's `tsdown.config.ts` and executed through `vp pack` from its `vite.config.ts`
- Shared dependency versions live in the `catalog` section of `pnpm-workspace.yaml`; workspace overrides live in the same file
- All packages output build artifacts to `dist/`
- Formatting and linting are handled by Vite+ (`vp check`) — do not introduce alternative linters or formatters
- Extend `@raurus/tsconfig` in every package's `tsconfig.json` — packages that need incompatible compiler options (e.g. JSX, DOM lib) may extend `@tsconfig/strictest` directly instead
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
- Ignored paths for linting and formatting are defined in `oxcignore.json` and consumed by the root `vite.config.ts`
- Agent skills are installed globally under `~/.agents/skills`; this repository does not vendor them
- Domain types and adapter contracts live in `packages/server/src/core/` and are exported via `@raurus/server/core`

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context — `CONTEXT.md` + `docs/adr/` at repo root. See `docs/agents/domain.md`.

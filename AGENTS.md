# Raurus Monorepo

## Project Context

Raurus is a TypeScript monorepo building a modular, contract-first web application framework. The project is managed with Bun workspaces and Turborepo.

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
├── apps/                   # Reserved for future app packages (currently empty)
├── turbo.json               # Turborepo pipeline config
└── package.json             # Root workspace config (bun@1.3.14)
```

## Tooling

| Tool                | Purpose                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| **turbo**           | Monorepo orchestration — `build`, `test`, `typecheck`, `dev` pipelines |
| **tsdown**          | Rolldown-based build tool for bundling packages (tsup successor)       |
| **oxlint**          | Rust-based linter, configured via `ultracite` presets                  |
| **oxfmt**           | Rust-based formatter, configured via `ultracite`                       |
| **vitest**          | Unit testing framework                                                 |
| **TypeScript 6**    | Type checking with `@tsconfig/strictest` as baseline                   |
| **@changesets/cli** | Versioning and changelog management                                    |

## Standards

- Use Bun as the package manager — all scripts use `bun run`, not `npm`, `yarn`, or `pnpm`
- All packages output build artifacts to `dist/`
- Formatting and linting are handled by oxfmt and oxlint via ultracite presets — do not introduce alternative linters or formatters
- Extend `@raurus/tsconfig` in every package's `tsconfig.json` — packages that need incompatible compiler options (e.g. JSX, DOM lib) may extend `@tsconfig/strictest` directly instead
- Use `tsdown` for building packages, not tsup, rollup, or esbuild directly
- Every package-level AGENTS.md references this root AGENTS.md
- **When a task touches one or more packages or examples, update the relevant `packages/<name>/AGENTS.md` or `examples/<name>/AGENTS.md`** to reflect any new conventions, patterns, dependencies, or architectural decisions introduced by the change
- **At the end of every task, verify `AGENTS.md` files are current** — check that root and any affected package-level or example-level AGENTS.md files accurately reflect the current codebase. If stale, update them before considering the task complete

## Workflow

- Run `bun run build` at the root to build all packages
- Run `bun run test` at the root to test all packages
- Run `bun run typecheck` at the root to type-check all packages
- Use `bun run check` for full linting and `bun run fix` for auto-fixes
- Use Changesets (`bun changeset add`) before committing feature or breaking changes

## Conventions

- Package names follow the `@raurus/<name>` pattern
- Packages use ESM (`"type": "module"`) exclusively
- Each package documents its own conventions in `packages/<name>/AGENTS.md`; examples document theirs in `examples/<name>/AGENTS.md`
- Ignored paths for linting and formatting are defined in `oxignore.json`
- Agent skills are locked via `skills-lock.json` and stored in `.agents/skills/`
- Domain types and adapter contracts live in `packages/server/src/core/` and are exported via `@raurus/server/core`

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context — `CONTEXT.md` + `docs/adr/` at repo root. See `docs/agents/domain.md`.

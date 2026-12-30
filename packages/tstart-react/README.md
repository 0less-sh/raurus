# @raurus/tstart-react

TanStack Start React adapter for Raurus page snapshots and visual editing.

## Framework peer dependencies

`@tanstack/react-start` and `@tanstack/react-router` are peer dependencies of `@raurus/tstart-react` and must be declared by the host TanStack Start application. Install them alongside this adapter rather than relying on a private copy:

```sh
pnpm add @raurus/tstart-react @tanstack/react-start @tanstack/react-router react react-dom
```

## Usage

- `@raurus/tstart-react` — exports `RaurusStartProvider` and re-exports the `@raurus/react` client API (`RaurusEditableText`, `RaurusEditableLink`, `RaurusEditableImage`, providers, hooks, and types).
- `@raurus/tstart-react/style.css` — forwards `@raurus/react/style.css`.
- `@raurus/tstart-react/server` — exports `loadRaurusStartSnapshot`, `RaurusStartSnapshotError`, snapshot input/error types, and `@raurus/core/page-paths` `RaurusPagePaths` helpers. Loaders accept `pagePaths` and `locale`; the client provider resolves browser-facing `location.publicHref` through the same contract and accepts the same client options. Apps using Paraglide can install `@raurus/paraglide` and pass its `createParaglideRaurusPagePaths` policy without declaring `@raurus/core` directly.

See `examples/tstart` and `examples/tstart-cf` for complete integrations.

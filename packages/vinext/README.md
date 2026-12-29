# @raurus/vinext

Vinext / Next App Router adapter for Raurus page snapshots and visual editing.

## Framework peer dependency

`vinext` is a peer dependency of `@raurus/vinext` and must be declared by the host Vinext application. Install it alongside this adapter rather than relying on a private copy:

```sh
pnpm add @raurus/vinext vinext react react-dom
```

## Usage

- `@raurus/vinext` — exports `RaurusVinextProvider` and re-exports the `@raurus/react` client API (editable components, providers, hooks, and types).
- `@raurus/vinext/style.css` — forwards `@raurus/react/style.css`.
- `@raurus/vinext/server` — exports `loadRaurusVinextSnapshot`, `loadRaurusVinextSnapshotResult`, `createRaurusPathnameRequestHeaders`, `RAURUS_PATHNAME_HEADER`, `RaurusVinextSnapshotError`, snapshot/header/cookie types, and `@raurus/core/page-paths` `RaurusPagePaths` helpers. Loaders accept `pagePaths` and `locale`; providers accept the same client options. Apps using next-intl can install `@raurus/next-intl` and pass its `createNextIntlRaurusPagePaths({ routing })` policy without declaring `@raurus/core` directly.

See `examples/vinext` for a complete integration.

# Framework-agnostic UI SDK Web Components

> Update 2026-12-30: `@raurus/core` also owns pure isomorphic `@raurus/core/page-paths` and `@raurus/core/theme` subpaths so server and framework code can share Page path, locale policy, and Raurus UI theme contracts without loading DOM, CSS, or Web Components; see [ADR-0010](0010-dynamic-paths-and-i18n.md) and [ADR-0011](0011-separate-raurus-ui-theme.md).

`@raurus/core` ships framework-agnostic custom elements built on `@ui-sdk/core` behaviors and rendered with `@ui-sdk/web`, rather than React components. The package exposes Web Components plus a bundled stylesheet so any consumer framework can integrate visual editing without adding React as a dependency.

## Considered Options

- **React components** — dropped; React context, hooks, and portals handled provider state and tooltip rendering but tied consumers to React.
- **UI SDK Web Components** — chosen; editing state lives in a `@ui-sdk/core` primitive and DOM behavior is rendered by `@ui-sdk/web` parts.

# Framework-agnostic UI SDK Web Components

`@raurus/core-ui` ships framework-agnostic custom elements built on `@ui-sdk/core` behaviors and rendered with `@ui-sdk/web`, rather than React components. The package exposes Web Components plus a bundled stylesheet so any consumer framework can integrate visual editing without adding React as a dependency.

## Considered Options

- **React components** — dropped; React context, hooks, and portals handled provider state and tooltip rendering but tied consumers to React.
- **UI SDK Web Components** — chosen; editing state lives in a `@ui-sdk/core` primitive and DOM behavior is rendered by `@ui-sdk/web` parts.

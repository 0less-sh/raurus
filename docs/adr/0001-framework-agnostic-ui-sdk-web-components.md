# Framework-agnostic UI SDK Web Components

`@raurus/core-ui` is an internal source package with framework-agnostic custom elements built on `@ui-sdk/core` behaviors and rendered with `@ui-sdk/web`, rather than React components. It exposes source Web Components plus styles to other workspace packages; `@raurus/react` bundles the primitive, types, and stylesheet so published React consumers do not depend on a separate core-ui package.

## Considered Options

- **React components** — dropped; React context, hooks, and portals handled provider state and tooltip rendering but tied consumers to React.
- **UI SDK Web Components** — chosen; editing state lives in a `@ui-sdk/core` primitive and DOM behavior is rendered by `@ui-sdk/web` parts.

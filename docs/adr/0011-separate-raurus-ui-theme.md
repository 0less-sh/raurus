# Separate Raurus UI theme from the host app theme

> Status: implemented 2026-12-30 (`@raurus/core`, `@raurus/react`, `@raurus/vue`, browser adapters, `@raurus/server`, examples). Builds on [ADR-0001](0001-framework-agnostic-ui-sdk-web-components.md) and [ADR-0006](0006-drawer-position-modes-and-controls.md).

Raurus-owned interface surfaces (Launcher, Drawer, and Admin surface/Dashboard) need their own light/dark switch. Coupling that switch to an app's `.dark` class or theme storage conflates two independent visual systems: a Tailwind/dark-class app theme and Raurus overlay styling cannot change separately, an app with another theming mechanism cannot control Raurus surfaces, and an app theme change silently restyles Raurus UI.

## Considered Options

- **Reuse the host app's `.dark` class** — dropped. It ties Raurus UI styling to one app theming convention and makes Raurus theme changes alter app-owned state.
- **Use `prefers-color-scheme` only** — dropped. It offers no explicit persisted override and cannot stay independent from an app-owned theme switch.
- **Persist a Raurus theme with a dedicated root attribute** — chosen. `document.documentElement` carries `data-raurus-theme="light|dark"` and `localStorage["raurus.theme"]` stores the chosen theme, separate from app classes/storage.
- **Import `@raurus/core/theme` in `@raurus/server` at runtime** — dropped. The server package's test/build graph must not depend on core's built subpath while workspace test tasks rebuild core. The server keeps matching admin theme constants/helpers locally and mirrors the shared contract.

## Decision

- `@raurus/core` provides pure isomorphic theme helpers and constants in the `@raurus/core/theme` subpath (also exported from the root entry): `THEME_ENUM`, `THEMES`, `Theme`, `THEME_ATTRIBUTE`, `THEME_STORAGE_KEY`, `isTheme`, `toggleTheme`, `readStoredTheme`, `writeStoredTheme`, `getDocumentTheme`, and `applyDocumentTheme`. Helpers accept injected `Window`/`Document` values with no module-level DOM access or side effects.
- Applying a theme sets `data-raurus-theme="light|dark"` on `document.documentElement`; it never toggles `.dark` or reads/writes app theme storage. An absent `data-raurus-theme` attribute uses Raurus's light styles; server-rendered examples set `data-raurus-theme="dark"` on `<html>` when dark is the default.
- `@raurus/core` scopes its dark component styles under `[data-raurus-theme="dark"]` instead of `.dark`. `@raurus/react` and `@raurus/vue` re-export the theme helpers, constants, and `Theme` type.
- The Provider root slot applies a stored `localStorage["raurus.theme"]` preference on bind (otherwise keeping a server-rendered `data-raurus-theme`) and listens for storage changes from other tabs. The Drawer options menu includes a `Theme: Dark`/`Theme: Light` switch after the Position switch and before Log out, showing the current Raurus UI theme and toggling/persisting it.
- `@raurus/server` admin pages render `<html data-raurus-theme="dark">` by default and its stylesheet uses `:root[data-raurus-theme="dark"]` tokens. The Dashboard header includes a matching theme button (`data-raurus-dashboard-theme-toggle`), applies a stored preference at startup, updates `data-raurus-theme`, persists `raurus.theme`, and syncs cross-tab storage changes. Admin theme constants live in `src/auth/constants.ts` and client helpers in `dashboard-client.tsx`, mirroring the core contract locally.
- Host apps keep ownership of their own theme switcher. Examples implement a **Site theme** (`app-theme` in `localStorage` and `.dark` on `<html>`) independently from the Raurus UI theme (`raurus.theme` and `data-raurus-theme`), and both switches remain independent on page reload and the Dashboard.
- Browser editing hides only Dashboard/logout controls when `hasAdminSurface` is false; the Raurus UI theme switch remains available in the Drawer menu.

## Consequences

- Apps and Raurus UI surfaces can switch light/dark independently; changing one never changes the other. UI copy labels distinguish **Site theme** from Raurus `Theme: ...` controls.
- `data-raurus-theme`, `raurus.theme`, `Theme: Dark`/`Theme: Light`, and `data-raurus-dashboard-theme-toggle` become public DOM/storage contracts to keep stable or migrate explicitly.
- The server package duplicates the theme attribute/storage constants instead of importing `@raurus/core/theme`; tests cover the shared contract, and changes to theme constants must stay aligned across core and server.
- Raurus does not infer a theme from the app's `.dark` class or `prefers-color-scheme`; apps or server HTML choose the initial `data-raurus-theme` value, and a stored preference overrides it on the client.

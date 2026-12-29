---
"@raurus/core": minor
"@raurus/react": minor
"@raurus/server": minor
---

Add separate light/dark theme switching for Raurus UI surfaces (Drawer and Admin Dashboard), independent from any app-owned theme, and order the Drawer options menu by importance.

- `@raurus/core`: add pure `@raurus/core/theme` helpers/constants (`THEME_ENUM`, `THEMES`, `Theme`, `THEME_ATTRIBUTE`, `THEME_STORAGE_KEY`, `isTheme`, `toggleTheme`, `readStoredTheme`, `writeStoredTheme`, `getDocumentTheme`, `applyDocumentTheme`) that set `data-raurus-theme` on `document.documentElement` and persist `localStorage["raurus.theme"]`, without touching an app's `.dark` class or storage. Scope core dark styles under `[data-raurus-theme="dark"]` instead of `.dark`. Add a `Theme: Dark`/`Theme: Light` switch to the Drawer three-dots menu (same single-button switch pattern as `Position`), apply a stored Raurus theme when the provider binds, sync cross-tab storage changes, and reorder the menu to `Open dashboard`, `Position`, `Theme`, `Log out`.
- `@raurus/react`: re-export the theme helpers, constants, and `Theme` type from `@raurus/core`.
- `@raurus/server`: add a `Theme: Dark`/`Theme: Light` toggle button to the Admin Dashboard header using the same Raurus theme contract as the Drawer (`localStorage["raurus.theme"]` + root `data-raurus-theme` attribute), applies a stored preference at startup, and listens for cross-tab storage changes. Admin pages now use `<html data-raurus-theme="dark">` and `:root[data-raurus-theme="dark"]` tokens instead of `.dark`.

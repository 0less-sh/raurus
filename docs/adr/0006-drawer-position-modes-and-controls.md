# Drawer positioning modes and editing controls

> Status: implemented 2026-12-26 (`@raurus/core`, `@raurus/react`, examples). Supersedes the Drawer positioning/drag behavior, placement of logout, and manual `Save changes` action from [ADR-0003](0003-raurus-admin-surface.md) §3–§4.
>
> Update 2026-12-26: the Dashboard link and logout form are hidden when `hasAdminSurface` is false for **Browser editing**; see [ADR-0008](0008-browser-editing-without-server.md). The remaining options menu controls and behavior below stand.
>
> Update 2026-12-30: the options menu also includes the Raurus UI theme switch (`Theme: Dark` / `Theme: Light`) after the position-mode switch and before logout. When `hasAdminSurface` is false, browser editing hides only the Dashboard link and logout form and keeps the position and theme controls. Theme switching follows [ADR-0011](0011-separate-raurus-ui-theme.md).

ADR-0003 kept the original **Drawer** behavior: positioned opposite the selected **Editable field**, draggable, with a `Save changes` action and logout only in the **Admin surface**. Once edits autosaved and the **Launcher** opened Edit mode, that Drawer still covered the content being edited and had no persistent placement or sizing across **Pages**, offered a redundant Save action, and made logging out require the Dashboard. This decision revisits the Drawer's layout and controls without changing the **Provider**/slot architecture or the server API.

## Considered Options

- **Keep the opposite/draggable Drawer with bottom-stuck mode** — dropped. The overlay obscured nearby content, and placement had to be adjusted in every edit session.
- **Fixed side-panel layout** — still rejected (ADR-0003); it reserves viewport space permanently and does not adapt to arbitrary page layouts.
- **Compact Drawer with auto and draggable position modes, resizing, autosave-only footer, and Drawer menu logout** — chosen.

## Decision

- The Drawer has a persisted **Drawer position mode** (`data-raurus-mode="auto" | "draggable"`), defaulting to `auto`. `localStorage["raurus.drawer.mode"]` restores `draggable`; legacy `current`/`bottom` values map to `draggable`/`auto`.
- In `auto` mode the Drawer positions adjacent to the selected **Editable field** on the best-fitting side with viewport gap and margin, clamps onscreen, and scrolls the page when the target is offscreen or cannot fit; with no **Selection** it sits near the bottom center. The drag handle is hidden.
- In `draggable` mode the Drawer docks to the side opposite the selected field's nearest viewport edge (`data-raurus-side="top|right|bottom|left"`). Dragging the handle pins a clamped position; the bottom-right resize handle resizes width/height with a 320×220 minimum, switches to pinned `draggable` mode, and saves size and position (`raurus.drawer.size`, `raurus.drawer.position`) so they restore across edit sessions and Pages. Returning to `auto` clears drag state and the stored position while keeping the size.
- The Drawer stays compact with inline SVG icons. Its footer has no manual Save action because edits autosave; it shows save status and **Publish** when available and hides when neither is shown. The header exit control flushes `onSave` and exits Edit mode, staying open and reporting failure if the flush fails.
- The options menu contains the Dashboard link, one position-mode button (`Position: Auto` / `Position: Draggable`), the Raurus UI theme switch (`Theme: Dark` / `Theme: Light`; see [ADR-0011](0011-separate-raurus-ui-theme.md)), and a logout form posting to `${dashboardUrl}/logout`, in that order. Logout requires a second click (`Confirm ?`) to submit. Exit Edit mode is still distinct from logout.
- `@raurus/core` owns the position/size and Raurus UI theme controls, while `onSave`, `onPublish`, `publishable`, and `hasUnpublishedDraft` remain caller-supplied options/states; framework `RaurusPageProvider` bindings derive the publish flags from `useRaurusPage`.

## Consequences

- Supersedes ADR-0003 §3's "keep existing Drawer positioning opposite the selected Editable field and its drag behavior", its "Leaving Edit mode is not logout; logout lives in the admin surface" restriction, and §4's `Save changes` button requirement. ADR-0003's admin namespace, identity, authorization, launcher, and save/flush contract remain.
- Drawer mode and placement are device-local browser state (`localStorage`), not **Owner** attributes or server content; they follow the browser profile, not an account across devices.
- Resizing from `auto` switches the Owner into `draggable` mode because a manual size cannot be applied to computed auto placement; switching back keeps the remembered size for future `draggable` use.
- The Drawer's mode, side, and status attributes, storage keys, and labels are public UI/DOM contracts to keep stable or migrate explicitly.

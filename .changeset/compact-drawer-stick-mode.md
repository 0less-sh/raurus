---
"@raurus/core-ui": minor
---

Make the Drawer compact and replace the old bottom-stuck layout with a position mode.

- Compact the Drawer header, controls, form fields, toolbar, footer, and action buttons.
- Default to `auto` position mode, which places the Drawer next to the selected element on the best-fitting side without clipping and scrolls the page when the target is offscreen, and add a `draggable` mode matching the previous pinned/docked behavior.
- Replace the header switch with a single `data-raurus-drawer-position-toggle` menu item (`Position: Auto` / `Position: Draggable`) and persist the selected mode.
- Replace the Dashboard text action with the Raurus logo icon plus an accessible label.

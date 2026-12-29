---
"@raurus/core": minor
---

Let authenticated owners enter edit mode by double-clicking an editable element in view mode.

- `<raurus-editable>` handles `dblclick` when `canEdit` is true and edit mode is off, calling `setEditMode(true, event)` so the Drawer opens and editable highlights appear just like the **Edit page** launcher, without selecting or starting to edit.
- Anonymous viewers and double-clicks while edit mode is already on are ignored; handled double-clicks prevent the target link's default action.
- Works automatically for React (`RaurusProvider`), Browser editing (`connectBrowserRaurus`), and framework adapters because the behavior lives in `@raurus/core` and examples need no wiring.

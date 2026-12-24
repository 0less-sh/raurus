---
"@raurus/core-ui": minor
---

Polish the Drawer editing experience:

- Give the Drawer a comfortable compact default width and spacing no longer squeezed by a manual save button.
- Remove the `Save changes` button because edits already autosave; the footer now shows save status and Publish only, while closing the Drawer (`X`) still flushes pending saves and exits Edit mode.
- Make the Drawer resizable from a bottom-right tip (`data-raurus-drawer-resize`) with a 320×220 minimum, and persist the last pinned position (`raurus.drawer.position`) and resized size (`raurus.drawer.size`) in `localStorage` across edit sessions and pages. Resizing pins the top-left, switches to draggable mode, and clamps to the viewport; switching back to auto clears the stored position while keeping the resized size.
- Fold image import into the preview frame: centered ghost `Replace image` (or `Import image` when empty) and red trash-icon remove buttons overlay the preview and are visible only while hovering or focusing the preview.
- Require confirmation for Drawer logout: the first click changes the button to `Confirm ?`, and the second click submits the logout form.
- Check explicit `onSave`/`onPublish` callbacks for save/publish availability instead of treating UI SDK's default event proxy handlers as provided handlers.

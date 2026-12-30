---
"@raurus/core": minor
---

Let pressing Escape exit edit mode while keeping the owner session.

- `@raurus/core` root slot handles `keydown` Escape when edit mode is on by calling `exitEditMode()`, flushing drafts/saving and clearing editing/selection before hiding the Drawer; `canEdit`/session state is unchanged so the owner stays signed in and the **Edit page** launcher returns.
- Escape closes an open Drawer options menu first; a subsequent Escape exits edit mode. Handled Escape events call `preventDefault()`, ignore composing events, and work across React providers, Browser editing, and framework adapters.

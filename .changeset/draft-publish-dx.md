---
"@raurus/core-ui": minor
"@raurus/react": minor
"@raurus/server": minor
---

Polish authored-content ownership and draft/publish UX:

- `@raurus/react` warns in development when `RaurusEditable` omits a stable explicit placeholder `id`/`placeholderId` or when duplicate placeholder ids appear on the same Page; changing an id or target tag/type creates a different Placeholder whose stored override no longer applies. Core-ui documents the explicit id + target tag/type contract. `useRaurusPage`/`RaurusPageProvider` track unpublished Draft changes.
- `@raurus/server` makes Publish a no-op when Draft rows equal the Published page (including both empty), returning the existing snapshot without bumping revision and reporting `published: false`; an unpublished empty Page returns `revision: 0`, `publishedAt: null`, `published: false` without creating an empty snapshot. Publish responses include `published`, and dashboard copy now says “Saved placeholders” and explains that defaults live in code, edits are stored overrides, and Publish promotes saved overrides.
- `@raurus/core-ui` adds `publishable` and `hasUnpublishedDraft` options/states: Publish is disabled and annotated “Nothing to publish yet” when Draft has no stored changes, Drawer save status reads “Draft saved” versus “Published”, a false `onPublish` result reports a no-op instead of “Published”, and the launcher shows an owner-only “Draft saved — publish to go live” cue after leaving Edit mode with unpublished Draft overrides. Capture remains hidden from Save (`"capture"` reason, no dirty/status/network changes).

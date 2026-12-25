---
"@raurus/core-ui": minor
"@raurus/react": minor
"@raurus/server": minor
---

Add editable `alt` text for image Placeholders.

- `@raurus/core-ui` includes `alt` in image Placeholder data, renders/applies the image `alt` attribute, reads it from authored DOM, and adds an `Alt text` field to the Drawer image form that preserves `alt` across image replace/remove.
- `@raurus/react` server rendering forwards stored image `alt` and tracks it alongside `url` for dirty/publish comparison.
- `@raurus/server` stores image `alt` (defaulting missing values from older stored data to `""`) and exposes an `Alt text` field in dashboard image editing and previews.

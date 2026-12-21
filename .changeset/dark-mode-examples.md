---
"@raurus/core-ui": minor
"@raurus/server": patch
---

Add dark mode styling across Raurus surfaces and examples.

- `@raurus/core-ui` styles gain `.dark` overrides for the launcher, Drawer, inputs, toolbar, image controls, and empty states.
- `@raurus/server` admin pages render with `<html className="dark">` and CSS custom-property light/dark tokens in `admin.css`.
- Vinext, TanStack Start, and Cloudflare TanStack Start examples default to dark (`<html className="dark">`) with class-based Tailwind `dark` variants for page content.

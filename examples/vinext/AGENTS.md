# Vinext Example

`vinext` is a vinext App Router app on Vite+ demonstrating `@raurus/core-ui` Web Components. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- App Router lives in `app/`. It uses vinext's Vite plugin without the Next.js or Turbopack CLI dependency.
- `app/raurus-provider.tsx` is a `"use client"` wrapper that renders `<raurus-provider enable-edit>` and imports `@raurus/core-ui` in an effect after hydration so custom-element upgrades do not cause hydration mismatches.
- `app/layout.tsx` imports `@raurus/core-ui/style.css` before `./globals.css`; pages render `<raurus-editable id="…">` around native HTML elements.
- `app/raurus-elements.d.ts` supplies React 19 JSX typings, keeping React out of `@raurus/core-ui`.
- `vite.config.ts` uses `defineConfig` from `vite-plus` with `vinext()`; Tailwind uses `@tailwindcss/postcss`.
- Scripts: `vp dev --port 3001`, `vp build`, `vinext start`.

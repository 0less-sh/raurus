# Vinext Example

`vinext` is a vinext App Router app on Vite+ demonstrating `@raurus/react` components. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- App Router lives in `app/`. It uses vinext's Vite plugin without the Next.js or Turbopack CLI dependency.
- `app/layout.tsx` imports `@raurus/react/style.css` before `./globals.css` and wraps route content in `RaurusProvider` from `@raurus/react`.
- `app/page.tsx` uses `RaurusEditable` from `@raurus/react` around native HTML elements (`h1`/`p`/`img`/`a`) instead of custom-element tags, demonstrating text, image, and link drawer forms.
- `vite.config.ts` uses `defineConfig` from `vite-plus` with `vinext()`; Tailwind uses `@tailwindcss/postcss`.
- Scripts: `vp dev --port 3001`, `vp build`, `vinext start`.

# Next.js Example

`next-example` is a Next.js 16 + React 19 + Tailwind CSS v4 App Router app built with vinext on Vite+, demonstrating `@raurus/core-ui` Web Components. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `src/app/raurus-provider.tsx` is a `"use client"` wrapper; it imports `@raurus/core-ui` to register custom elements and renders `<raurus-provider enable-edit>` in the root layout.
- Pages render `<raurus-editable id="…">` around native HTML elements. `layout.tsx` imports `@raurus/core-ui/style.css` before `./globals.css`.
- Custom-element JSX typings live in `src/app/raurus-elements.d.ts`, keeping React out of the package.
- React Compiler is enabled through `vinext({ react: { compiler: true } })` in `vite.config.ts` (requires `oxc-transform-react`); Tailwind uses `@tailwindcss/postcss`; `tsconfig.json` is Next.js's own config and does not extend a workspace base.
- `package.json` runs Vite+ for dev/build (`vp dev --port 3001`, `vp build`) and `vinext start` for production.

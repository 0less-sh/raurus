# Example: Next.js

`next-example` lives in `examples/next-example/`. It is a Next.js 16 + React 19 + Tailwind CSS v4 app that integrates `@raurus/core-ui` Web Components to demonstrate visual editing in an App Router context.

## Architecture

```
examples/next-example/
├── src/
│   └── app/
│       ├── favicon.ico
│       ├── globals.css         # Tailwind v4 imports + Geist font variables
│       ├── layout.tsx          # Root layout — imports package styles and wraps children in RaurusProvider
│       ├── page.tsx            # Home page — renders raurus-editable elements
│       ├── raurus-elements.d.ts # React JSX typings for the custom elements
│       └── raurus-provider.tsx # Client wrapper importing @raurus/core-ui and rendering raurus-provider
├── public/                     # Static assets
├── next.config.ts              # Next.js config with reactCompiler: true
├── package.json
├── postcss.config.mjs          # PostCSS config for @tailwindcss/postcss
├── tsconfig.json
└── vite.config.ts              # Vite+ config used by the vinext scripts
```

## Key Concepts

- **RaurusProvider integration** — `raurus-provider.tsx` is a client component that imports `@raurus/core-ui` (registering the custom elements) and renders `<raurus-provider enable-edit>` around children in the root layout
- **Editable fields** — Pages use `<raurus-editable id="…">` around real HTML elements; the package binds behavior to the inner element and keeps its native tag semantics
- **Styles** — `layout.tsx` imports `@raurus/core-ui/style.css` before the app's Tailwind stylesheet
- **React Compiler** — Next.js config enables `reactCompiler: true` for compile-time optimizations
- **Fonts** — Uses Geist and Geist Mono via `next/font/google` with CSS variables

## Conventions

- All pages use the App Router (no Pages Router)
- `@raurus/core-ui` is imported in the client wrapper only; pages render custom element tags directly
- Custom element JSX typings live in `raurus-elements.d.ts` so the example under React 19 type-checks without the package depending on React
- Tailwind CSS v4 with `@tailwindcss/postcss` plugin
- `tsconfig.json` is Next.js's own config (it does not extend a workspace base)
- Root Ultracite rules apply here too: arrow-function components, `import type` for type-only imports, no unnecessary `async`

## Workflow

- `pnpm dev` starts the Next.js dev server
- `pnpm build` builds for production
- `pnpm dev:vinext` / `pnpm build:vinext` run the Vite+ (vinext) variants
- Dependencies on `@raurus/core-ui` use `workspace:*`

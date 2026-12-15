# Example: Next.js

`next-example` lives in `examples/next-example/`. It is a Next.js 16 + React 19 + Tailwind CSS v4 app that integrates `@raurus/core-ui` to demonstrate visual editing in an App Router context.

## Architecture

```
examples/next-example/
├── src/
│   └── app/
│       ├── favicon.ico
│       ├── globals.css         # Tailwind v4 imports + Geist font variables
│       ├── layout.tsx          # Root layout — wraps children in RaurusClientProvider
│       └── page.tsx            # Home page — renders EditableDiv components
├── public/                     # Static assets
├── next.config.ts              # Next.js config with reactCompiler: true
├── package.json
├── postcss.config.mjs          # PostCSS config for @tailwindcss/postcss
├── tsconfig.json
└── vite.config.ts              # Vite+ config used by the vinext scripts
```

## Key Concepts

- **RaurusClientProvider integration** — The root layout wraps children in `<RaurusClientProvider url="http://localhost:3000" enableEdit>`, providing edit-mode state to all pages
- **Editable components** — Pages import editable components from `@raurus/core-ui/client` and render them with `id` and `className` props
- **React Compiler** — Next.js config enables `reactCompiler: true` for compile-time optimizations
- **Fonts** — Uses Geist and Geist Mono via `next/font/google` with CSS variables

## Conventions

- All pages use the App Router (no Pages Router)
- Components import from `@raurus/core-ui/client` (client-side exports)
- Tailwind CSS v4 with `@tailwindcss/postcss` plugin
- `suppressContentEditableWarning` is handled internally by `@raurus/core-ui` — do not suppress it at the app level
- `tsconfig.json` is Next.js's own config (it does not extend a workspace base)
- Root Ultracite rules apply here too: arrow-function components, `import type` for type-only imports, no unnecessary `async`

## Workflow

- `pnpm dev` starts the Next.js dev server
- `pnpm build` builds for production
- `pnpm dev:vinext` / `pnpm build:vinext` run the Vite+ (vinext) variants
- Dependencies on `@raurus/core-ui` use `workspace:*`

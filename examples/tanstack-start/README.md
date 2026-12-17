# TanStack Start Example

TanStack Start example built with Vite+ and `@raurus/react`.

## Backend route

`src/routes/api/raurus/$.ts` mounts the `@raurus/server` fetch handler at `/api/raurus` (Scalar docs at `/api/raurus/docs`). Content is stored in memory; uploads persist under `.data/uploads`. The UI does not call the API yet.

## Scripts

- `pnpm dev` — start the Vite+ dev server on port 3000
- `pnpm build` — build production output with Vite+
- `pnpm preview` — preview the production build

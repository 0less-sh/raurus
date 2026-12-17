# Vinext Example

App Router example using [vinext](https://github.com/cloudflare/vinext) on Vite+ with `@raurus/react`.

## Backend route

`app/api/raurus/[...path]/route.ts` mounts the `@raurus/server` fetch handler at `/api/raurus` (Scalar docs at `/api/raurus/docs`). Local development persists content and asset metadata to `.data/raurus.sqlite` (`createLocalRepository`) and uploads to `.data/uploads` (`createLocalStorage`); signed upload PUTs under `/api/raurus/uploads` are handled by the same fetch handler. The UI does not call the API yet.

## Scripts

- `pnpm dev` — start the Vite+ dev server on port 3001
- `pnpm build` — build production output with Vite+
- `pnpm start` — start the vinext production server

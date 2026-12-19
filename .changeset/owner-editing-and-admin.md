---
"@raurus/auth": minor
"@raurus/server": minor
"@raurus/core-ui": minor
"@raurus/react": minor
---

Add the owner onboarding, login, and Edit-mode flow:

- New optional `@raurus/auth` package built on Better Auth 1.7: configurable admin surface (default `/_raurus`) with server-rendered React JSX pages (`react`/`react-dom` peer dependencies) serving setup, login, browser password recovery (forgot/reset password using an injected `sendResetPassword` sender), dashboard, session status, and logout; atomic first-user claim with expired-claim recovery; disabled public signup; secure cookie/origin defaults; lazy schema migrations; and `createRaurusAuthorize`.
- `@raurus/server` adds the operation-aware `authorize` seam, default-denied mutations (`allowAnonymousWrites` opt-in for demos/tests), Origin/Fetch Metadata protection with `trustedOrigins`, docs gating, and `ContentRepository.listPages` across adapters. The default content API prefix moves to `/_raurus/api` (with local uploads at `/_raurus/api/uploads`), aligning it with the reserved `/_raurus` namespace.
- `@raurus/core-ui` and `@raurus/react` add the owner launcher, Drawer close/dashboard/save controls, a no-confirmation `Remove image` button that clears the image URL, save status/flush handling, `"capture"` change reasons so initial DOM capture is not saved, `RaurusPageProvider`, and `useRaurusPage` for page loading, debounced saves, and asset uploads.
- Environment fallbacks in `@raurus/server/storage/local` and both example apps are validated with `@t3-oss/env-core` and ArkType; both examples include `.env.example` and a local `.env`. `@raurus/auth` consumes only explicit `createRaurusAuth` parameters and reads no environment variables.
- Browser password recovery replaces CLI database recovery; the `@raurus/auth` CLI, its `bin`/`./cli` export, and `RAURUS_AUTH_DATABASE_PATH` library env fallback are removed.
- Both example apps are wired end-to-end to the auth/admin surface and page editing.

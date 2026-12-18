---
"@raurus/auth": minor
"@raurus/server": minor
"@raurus/core-ui": minor
"@raurus/react": minor
---

Add the owner onboarding, login, and Edit-mode flow:

- New optional `@raurus/auth` package built on Better Auth 1.7: configurable admin surface (default `/_raurus`) serving setup, login, dashboard, session status, and logout; atomic first-user claim; disabled public signup; secure cookie/origin defaults; lazy schema migrations; `createRaurusAuthorize`; and the `raurus-auth` CLI for setup/password recovery.
- `@raurus/server` adds the operation-aware `authorize` seam, default-denied mutations (`allowAnonymousWrites` opt-in for demos/tests), Origin/Fetch Metadata protection with `trustedOrigins`, docs gating, and `ContentRepository.listPages` across adapters. The default content API prefix moves to `/_raurus/api` (with local uploads at `/_raurus/api/uploads`), aligning it with the reserved `/_raurus` namespace.
- `@raurus/core-ui` and `@raurus/react` add the owner launcher, Drawer close/dashboard/save controls, save status/flush handling, `"capture"` change reasons so initial DOM capture is not saved, `RaurusPageProvider`, and `useRaurusPage` for page loading, debounced saves, and asset uploads.
- Both example apps are wired end-to-end to the auth/admin surface and page editing.

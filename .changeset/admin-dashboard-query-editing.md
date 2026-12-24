---
"@raurus/server": minor
---

Switch the built-in admin dashboard to a TanStack Query client app that fetches its data client-side from session-protected JSON endpoints (`GET {adminPath}/dashboard/api/pages`, `GET {adminPath}/dashboard/api/pages/{pageId}/placeholders`, and `PUT {adminPath}/dashboard/api/pages/{pageId}/placeholders/{placeholderId}`). Add placeholder ID search to the dashboard with the query stored in the `q` URL parameter alongside the selected `page`, and let owners edit text, image, and link placeholders inline and save drafts. The dashboard client ships as a self-contained browser bundle embedded at `vp pack` time via the private `@raurus/vite-custom-plugins` package, with CSP updated to allow same-origin API fetches and image previews.

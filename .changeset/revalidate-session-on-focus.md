---
"@raurus/core-ui": patch
"@raurus/react": minor
"@raurus/server": patch
---

Revalidate owner editing capability when the page tab regains focus.

- `useRaurusPage` now re-fetches `{adminPath}/session` on `window` `focus` and visible `visibilitychange` (deduping concurrent checks) and updates `canEdit`; transient network failures keep the current capability. Logging back in in another tab restores the launcher on focus.
- Revoking `can-edit` in `@raurus/core-ui` exits Edit mode, clears selection/editing/hover, and hides the Drawer/launcher so a dashboard logout in another tab removes editing on focus.
- Admin dashboard pages (`/_raurus/dashboard`) include a same-origin `{adminPath}/dashboard.js` (CSP `script-src 'self'`) that reloads the dashboard on `focus` or visible `visibilitychange`, refreshing the server-fetched page and Placeholder lists (or redirecting to login if the session ended).
- Added core-ui revocation, React focus-revalidation, and dashboard refresh-script tests.

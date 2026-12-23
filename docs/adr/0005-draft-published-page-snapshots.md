# Draft and published page snapshots

Owner edits must not go live until explicitly published, and framework integrations must render saved content on the server without a client-fetch waterfall. `@raurus/server` keeps each **Page**'s editable **Placeholders** as a **Draft** and stores a per-page **Published page**; public reads and server-rendered **Page snapshots** use only the Published page, while the Draft is read only in owner **Edit mode**.

## Considered Options

- **Live saves with last-write-wins (ADR-0003 §4)** — dropped once draft/publish shipped. Saving a Placeholder changed visitor-facing content immediately and offered no explicit boundary between editing and going live.
- **Per-Placeholder published rows** — dropped in favor of replacing the whole Published page as one snapshot. A whole-page snapshot captures deletions by replacement, carries a single revision and `publishedAt`, and lets public reads fetch one page document; Draft rows stay per-Placeholder for last-write-wins editing.
- **Loopback HTTP snapshot loader** — dropped. `getPageSnapshot` calls the same `page:read` authorizer, repository, and session lookup directly, which avoids self-fetching through the app, carries session cookies back, and stays framework-agnostic per ADR-0002.
- **Framework loaders in the core server** — dropped. `@raurus/server` remains `Request`/`Response`-only; `@raurus/tanstack-start` and `@raurus/vinext` are thin adapters for request pathname, cookies, route loader/RSC wiring, and navigation behavior.
- **Cacheable HTML containing edit capability** — dropped for v1. A Page snapshot includes per-session **Edit capability**, so responses containing it are dynamic and not shared-cacheable. Serving published-only cached HTML plus a separate client session check is deferred.

## Decision

### Draft and Published page

- **Draft** is the existing per-Placeholder row set (`listPlaceholders`, `savePlaceholder`, `deletePlaceholder`). Autosave, Drawer save, exit flush, and debounced writes modify only the Draft; they never change visitor-facing content.
- **Published page** is a per-page repository snapshot (`getPublishedPage` / `publishPage`) holding the whole page's Placeholders, a monotonically increasing `revision`, and `publishedAt`. `POST {path}/pages/{pageId}/publish` validates draft image/link URLs and ready local image assets, then atomically replaces the Published page from current Draft rows. Publish is explicit and never triggered by Save, navigation, or exiting Edit mode. Deletions are captured by replacing the whole snapshot.
- Publish is a no-op when Draft rows equal the Published page (including both empty): `publishPage` returns the existing snapshot without bumping `revision` or `publishedAt` and reports `published: false`; when neither side has content and no Published page exists yet, it returns `revision: 0` and `publishedAt: null` without creating an empty snapshot. `published: true` means a new revision was written.
- Placeholders are addressed by developer-authored, stable ids and target tags; omitted ids fall back only to a per-mount generated id in development with a warning, and duplicate ids on a Page warn in development. Changing an id or target tag/type creates a different Placeholder, so previously stored content no longer applies.
- Existing Placeholder rows bootstrap into Published revision 1 once across memory, SQL, D1, Turso, Postgres, and Mongo adapters (marker `published_bootstrap_v1`).
- Public `GET {path}/pages/{pageId}` and **Page snapshots** read the Published page only. `GET {path}/pages/{pageId}/draft` requires `page:draft:read`; the client loads it only when entering Edit mode and reloads the Published page after leaving Edit mode.
- **Authored content** remains template-owned: a Placeholder with no stored row is **Captured** into the **Placeholder store** so it is selectable and editable, but Capture is not a Save. Only an Owner change creates Draft content; unchanged authored Placeholders stay out of Draft and Published page and continue to render from markup. If an Owner reverts a changed authored Placeholder, it remains an explicit Draft override.
- Pages are identified by normalized URL pathname (leading `/`, trailing slashes removed, `decodeURI` applied, query and hash excluded). Query strings do not distinguish Pages; custom `basePath`, rewrites, and i18n pathname divergence remain deferred.
- Draft assets are public/unlisted-by-UUID in v1; public snapshots never reference them because public reads only touch Published pages. Preview tokens, rollback/history, and draft-asset access hardening remain roadmap work.

### Server-side Page snapshots

- `createRaurus` exposes `getPageSnapshot(request, pageId)`. It normalizes the page id, authorizes `page:read`, reads the Published page, looks up the Better Auth session for `canEdit`, and returns a typed result: `{ ok: true, snapshot: { pageId, placeholders, canEdit }, setCookies }` or `{ ok: false, error: { status, message } }` for 401/403. It is request-scoped with no module-level request state, avoids loopback HTTP, and defaults `canEdit` to `false` when session lookup fails.
- A **Page snapshot** is plain serializable JSON (`{ pageId, placeholders, canEdit }`). Framework wrappers seed the Provider without an initial client fetch, remount keyed by page id so state cannot leak across navigation, forward session `Set-Cookie` headers, and discard the snapshot with a client-fetch fallback when the hydrated pathname disagrees with the snapshot.
- SSR renders stored Placeholder content into **Editable field** HTML through `getInitialPlaceholder` and `resolvePlaceholderRender` (text HTML, image `src`, link `href`/text), using **Authored content** only when no stored value exists. Focus/visibility session revalidation remains on the client.
- `@raurus/tanstack-start` provides the server snapshot loader in root route loaders/server functions, cookie forwarding through `appendResponseHeader`, and flush-before-navigate with `useBlocker`. `@raurus/vinext` provides the Server Component loader, pathname middleware header helper, and best-effort flush on client navigation; static/SPA/client-only integrations keep client-fetch mode.
- Responses carrying `canEdit` are dynamic (`no-store`) and must not be shared-cached. Draft content is never included in public HTML.

## Consequences

- ADR-0003 §4's direct-to-live save model and its "Draft/publish is roadmap work" note are superseded by this decision; ADR-0003's admin surface, owner setup, auth, launcher, Drawer, and save/flush behaviors otherwise stand.
- Repository adapters gain Published page storage plus the one-time draft-row bootstrap; the dashboard lists stored draft/published Pages and labels them as saved placeholders so authored-only Pages remain invisible until an Owner changes content.
- The Drawer disables Publish with a “Nothing to publish yet” annotation when Draft has no stored changes, shows “Draft saved” versus “Published,” and the launcher shows an owner-only “Draft saved — publish to go live” cue after leaving Edit mode. The dashboard uses “saved placeholders” wording and includes the mental model: defaults live in code; edits are saved overrides; Publish promotes saved overrides.
- Draft concurrency remains last-write-wins with no revision/If-Match conflict checks; multi-tab/conflict handling is deferred.
- Server-side rendering requires framework adapter wiring or an equivalent Page snapshot source; client-fetch behavior remains the default fallback.

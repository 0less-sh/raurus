# Raurus admin surface and owner onboarding

> Status: implemented 2026-12-18 (`@raurus/server`, `@raurus/core`, `@raurus/react`, examples). Future items are tracked in [`docs/roadmap.md`](../roadmap.md).
>
> Update 2026-12-18: the CLI recovery path in §2 is superseded by browser password recovery; see [ADR-0004](0004-browser-password-recovery.md).
>
> Update 2026-12-20: the auth/admin surface is folded into `@raurus/server` and composed by `createRaurus` (`{ fetch }` handles both the content API and admin routes); `@raurus/auth` is removed as a separate package. References to `@raurus/auth` below describe the original design.
>
> Update 2026-12-23: §4's direct-to-live save model and its "Draft/publish is roadmap work" note are superseded by Draft and Published page snapshots; see [ADR-0005](0005-draft-published-page-snapshots.md). The rest of §4 (save/flush contract, Drawer actions, image upload) and the other sections still stand, except as updated below.
>
> Update 2026-12-26: §3's opposite/draggable-only Drawer positioning and admin-surface-only logout, and §4's manual `Save changes` action, are superseded by Drawer position modes, autosave-only footer, and Drawer-menu logout; see [ADR-0006](0006-drawer-position-modes-and-controls.md).
>
> Update 2026-12-26: §5's v1 Dashboard scope (page list and Placeholder overview only) and server-rendered Dashboard presentation are superseded by client-side search and inline Draft editing; see [ADR-0007](0007-client-side-dashboard-editing.md).
>
> Update 2026-12-26: Browser editing adds a no-server, no-Owner path with `hasAdminSurface`/`drawerHint` capability and copy seams; see [ADR-0008](0008-browser-editing-without-server.md). The server-backed admin surface and owner model below still stand.
>
> Update 2026-12-30: §3's Edit mode entry/exit gains two owner shortcuts in `@raurus/core`: when `canEdit` is true, double-clicking an **Editable field** in view mode enters **Edit mode** without selecting or editing it (ignored for anonymous viewers and while Edit mode is already on; handled link double-clicks prevent the link default), and pressing Escape exits Edit mode while keeping the owner session (closing an open Drawer options menu first). The Launcher and `X` flows below still stand.

Raurus needs an owner-facing path for first-time setup, login, and operations that do not belong in the on-page editor. At the time of this decision, `@raurus/server` had no authentication or authorization boundary, `@raurus/core` owned **Edit mode**, Selection, Editing, the **Drawer**, and the in-memory **Placeholder store**, and both examples enabled Edit mode unconditionally. The owner journey also needed a way to connect page content to the server, upload images, and show save state without making every visitor an editor.

The product direction after research review is:

- a reserved, configurable admin namespace for setup, login, and dashboard;
- a built-in framework-agnostic admin surface rather than per-framework auth pages;
- an owner-only floating launcher on normal pages that enters Edit mode and reveals the Drawer;
- a v1 dashboard limited to a page list and Placeholder overview, with future capabilities tracked in [`docs/roadmap.md`](../roadmap.md).

## Considered Options

- **Live-page owner toolbar only** — rejected. The earlier research recommended an owner toolbar on the page, but setup and login still need a destination, and non-placeholder operations need a dashboard. The launcher replaces the toolbar as the on-page entry control.
- **Framework-owned admin pages** — rejected as the default. Requiring each framework app to implement setup, login, and dashboard routes repeats auth UI across vinext, TanStack Start, and future integrations. Built-in pages served through a Web `Request`/`Response` handler preserve framework-agnostic integration; themable or headless admin surfaces can be added later.
- **Hardcoded `/_raurus` prefix** — rejected. The admin prefix is configurable; `/_raurus` is the default reserved namespace. Next/vinext treats `_`-prefixed folders as private (`%5Fraurus` is required to expose that URL), and TanStack Router treats `_` as a pathless-layout prefix (escaping is required). The server recognizes the configured prefix regardless of framework route-file naming.
- **Unconditional `enableEdit`** — rejected for production integration. It exposes editor affordances to every visitor. Integrations using the launcher must leave the Provider uncontrolled and call `setEditMode`; controlled `enableEdit` remains supported for explicit embed scenarios.
- **Open signup, hosted accounts, or site-owned login as the default** — rejected. First-user setup is gated by a one-time claim token and a zero-user invariant; no public Raurus signup exists. Identity can still be delegated to an existing site auth layer through the `authorize` seam, and an optional Better Auth-backed package supplies the built-in experience.
- **Default-open server mutations** — rejected. Raurus content mutations and asset operations default to denied unless authorized or explicitly opened for a development/demo setup.
- **Fixed side-panel Drawer** — rejected for v1. Keep the existing Drawer behavior: positioned opposite the selected Editable field, draggable, with the existing clamp/viewport behavior. Moving its drag handle is required so the requested `X` can occupy top-left.

## Decision

### 1. Admin namespace and route state machine

- The admin prefix is configurable (`adminPath`, default `/_raurus`); the content API prefix defaults to `/_raurus/api` under that reserved namespace and remains configurable via `path` (independent when overridden).
- An optional `@raurus/auth` package provides identity plus the built-in, framework-agnostic admin fetch handler mounted at `adminPath`. The integrator mounts catch-all routes for the content API and the admin prefix (`/_raurus/api` and `/_raurus` by default); no framework-specific auth UI is required.
- Route behavior when no users exist:
  - `GET {adminPath}`, `{adminPath}/login`, and `{adminPath}/dashboard` redirect to `{adminPath}/setup`.
  - `GET {adminPath}/setup` renders the first-user claim form. `POST` creates the owner only with a valid one-time token and only while the user count is zero, then establishes a session and redirects to the dashboard.
- Route behavior when users exist but the request has no valid session:
  - `GET {adminPath}` and `GET {adminPath}/setup` redirect to `{adminPath}/login`.
  - `GET {adminPath}/login` renders the login form.
  - `GET {adminPath}/dashboard` redirects to `{adminPath}/login?next=/dashboard`.
- Route behavior with a valid session:
  - `GET {adminPath}`, `/login`, and `/setup` redirect to `{adminPath}/dashboard`.
  - `GET {adminPath}/dashboard` renders the dashboard.
  - `POST {adminPath}/logout` invalidates the session, clears the cookie, and redirects to `/login`.
- After the first owner exists, the setup `POST` is permanently unavailable; the pages redirect as above, and API attempts fail without creating a user.
- Add `GET {adminPath}/session` returning `{ authenticated, canEdit }` with `no-store`. Admin responses are never publicly cached. Public pages must not embed owner-specific edit chrome into cacheable HTML; the launcher obtains edit capability from this endpoint (or a server-provided hint on an already-dynamic page).
- `next` redirects are restricted to same-origin relative paths. Admin and site share an origin so the `HttpOnly`, `Secure`, `SameSite=Lax` session cookie works without third-party-cookie issues.

### 2. Authorization and first-user identity

- `@raurus/server` gains an operation-aware `authorize({ request, operation, params })` seam called before content reads as configured, and before every Placeholder/asset mutation. It maps denial to consistent 401/403 JSON errors and never leaks resource existence to unauthorized callers.
- Mutations default to denied when neither an authorizer nor an explicit public/dev access option is configured. Signed local upload PUTs remain capability-URL checked; asset declaration and completion are authorized.
- Add an unsafe-method Origin/Fetch Metadata guard with configurable trusted origins, plus docs/spec gating. Core stays Web-API-only and does not import auth libraries.
- `@raurus/auth` is optional and built on Better Auth with public signup disabled. Default login is email/password; passkeys are an optional enrollment, and browser password recovery through an injected reset-email sender replaces the earlier CLI recovery path (see [ADR-0004](0004-browser-password-recovery.md)). Magic link/OAuth can be added when email/provider infrastructure exists.
- First-user claim tokens are high-entropy, hashed at rest, short-lived, single-use, rate-limited, and compared in constant time. The zero-user invariant is enforced atomically in storage, not by a read-then-write check. Environment-seeded bootstrap is documented only as an optional fallback.
- The server-side session is the security boundary. Client Edit mode is presentation state only.

### 3. Launcher, Edit mode, and Drawer

- On non-admin pages wrapped by the Provider, render a bottom-right floating launcher only when the server-confirmed session can edit and Edit mode is off.
- Clicking the launcher enters Edit mode and shows the Drawer; the launcher is hidden. With no Selection, the Drawer keeps its existing empty prompt and asks the owner to select an Editable field.
- The Drawer gets an `X` at top-left that exits Edit mode, closes the Drawer, and restores the launcher. Before exiting, flush pending saves; if flushing fails, keep the Drawer open and show the failure instead of dropping changes.
- Add a `Go to dashboard` action on the Drawer that opens `{adminPath}` (which resolves to dashboard or login) in a new tab with `target="_blank"` and `rel="noopener noreferrer"`.
- Keep the existing Drawer positioning opposite the selected Editable field and its drag behavior. Move the drag handle away from top-left to make room for the close control.
- Leaving Edit mode is not logout; logout lives in the admin surface. Edit mode is per page load/tab and resets to viewer mode on reload. Integrations can opt out of the launcher for pages without editable content.
- Launcher-driven integrations leave `enableEdit` absent and toggle through `setEditMode`; they do not mix controlled `enableEdit` with imperative toggling. Existing controlled embed usage remains supported.

### 4. Placeholder loading, saving, and uploads

- Load the page's Placeholders before the Provider mounts and pass the snapshot as `initialPlaceholders`; later prop changes do not reseed the Placeholder store.
- Initial Editable-field DOM capture must not be treated as a user save. Add a clear capture/hydration distinction or suppress save callbacks for it.
- Add a save/flush contract with dirty tracking and visible `Saving… / Saved / Failed` status. Recommended first behavior is debounced autosave with explicit flush on Drawer save, on `X` exit, and before logout/navigation warnings; the Drawer's `Save changes` button must trigger a real flush rather than remain inert.
- Wire image replacement through `resolveImage`: `POST /assets` → signed direct PUT → `POST /assets/{assetId}/complete` → return `asset.url` to the image Placeholder. Do not persist image data URLs in production.
- v1 saves directly to the live content version and is last-write-wins; the owner UI must state that saved changes go live and surface failures. Draft/publish is roadmap work.

### 5. Dashboard v1

- The dashboard contains only a page list and a Placeholder overview for the selected page.
- Pages are derived from stored Placeholder data: add a repository operation to list page ids with Placeholder counts or summaries across the memory, SQL, D1, Turso, Postgres, and Mongo adapters; reuse existing `listPlaceholders` for the overview.
- Asset library, page management, user management, publishing, and other operations are not in v1 and are recorded in [`docs/roadmap.md`](../roadmap.md).

## Consequences

- Default-deny is a breaking server behavior change; tests and examples need explicit development/public configuration until auth is wired.
- The built-in admin surface introduces `@raurus/auth` as an optional package with auth database schema/migration obligations. A bounded integration spike verifies Better Auth across the supported runtimes before shipping; sites with existing auth can use the `authorize` seam directly.
- Repository adapters expand by the page-list query and require adapter tests plus a Changeset.
- Framework route files need escaping or configuration for the default `/_raurus` prefix, including the nested `/_raurus/api` content endpoint; both examples must verify their mounted paths.
- The Drawer header, slot state, and save flow change in `@raurus/core` and framework bindings; existing mirror editing and drag behavior stay intact.
- Live, last-write-wins saves and single-owner access are explicit v1 limits; future recommendations live in the roadmap rather than being silently folded into implementation.

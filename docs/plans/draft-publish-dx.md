# Draft-publish-dx landing plan

Status: planning only. This document does not implement the remaining work.

Branch under review: `draft-publish-dx` at `8efdd08` (2 commits ahead of `main` at `cce5a79`: `1ec9556` docs/domain model and `8efdd08` feature polish).
Plan branch: `draft-publish-plan`, which sits on top of `draft-publish-dx` in this worktree (initial plan commit `c2efeb4`; this revision replaces it).
Audited and updated: 2026-12-23.

> Release PR #6 is intentionally on hold. This plan excludes all release work: do not touch the
> release PR, `changeset-release/main`, version bumps, changelog generation, npm publishing, or
> release workflow configuration. The `.changeset/draft-publish-dx.md` file in this branch is
> ordinary feature work and is reviewed here only for correctness.

## 1. What `draft-publish-dx` changes

`main` already contains the draft/published page snapshot backend and framework snapshot adapters. This branch adds two commits:

1. **`1ec9556` — `docs: record draft/published domain model and ADR-0005`**
   - Rewrites `CONTEXT.md` with Page, Placeholder, Authored content, Asset, Provider, Placeholder store, Editable field, Edit mode, Capture, Drawer, Launcher, Draft, Published page, Save, Publish, Page snapshot, Owner, Edit capability, Setup, Admin surface, and Dashboard vocabulary.
   - Adds `docs/adr/0005-draft-published-page-snapshots.md` and marks ADR-0003 §4's direct-to-live save model superseded.
   - Updates `docs/agents/domain.md`, `docs/roadmap.md`, and the ADR-0003 header note.

2. **`8efdd08` — `feat: polish authored-content and draft/publish UX`**
   - **`@raurus/core-ui`**:
     - Adds `PublishHandler` (`() => boolean | void | Promise<boolean | void>`), `publishable` (default `true`), and `hasUnpublishedDraft` (default `false`) options/state; `onPublish` accepts the handler type; `requestPublish()` resolves `true` for a written publish and `false` when the handler returns `false` or is absent (`packages/core-ui/src/raurus/types.ts:17-19,43-48,78-82,98-100`, `api.ts:165-172`, `index.ts:46-76`).
     - Drawer disables Publish and labels it “Nothing to publish yet” when `publishable` is false, shows “Draft saved” instead of “Saved”, reports `false` from `onPublish` as `"unchanged"` → “Nothing to publish yet”, and extends the hint copy (`slots/drawer.ts:296-299,469-510,569-590`).
     - Launcher adds a `data-raurus-launcher-status` status element showing “Draft saved — publish to go live” when `hasUnpublishedDraft` is true (`slots/launcher.ts:15-36`); styles the launcher cue and disabled cursor (`src/styles/index.css:54-64,236-238,325-328`).
     - Adds 3 core-ui tests and updates the existing “Saved” → “Draft saved” expectation (`raurus.test.ts:607-707,922-924`).
   - **`@raurus/react`**:
     - `RaurusEditable` warns in development when no explicit placeholder id is given (checking `placeholderId`, `id`, and target child `id`) and warns on duplicate explicit ids per `RaurusProvider` via a new registry context; adds `src/dev.ts` and `src/env.d.ts` (`components/editable.tsx:103-149`, `components/provider.tsx:48-53,123-145`, `dev.ts`, `env.d.ts`).
     - `useRaurusPage` tracks the known Draft and Published maps, adds `hasUnpublishedDraft` to its result, changes `handlePublish` to return `Promise<boolean>`, and interprets a Publish response's `published: false` as a no-op (`hooks/use-raurus-page.ts:140-173,444-463,540-577,631-644,824-842,872-898,930-943,963-1026`).
     - `RaurusPageProvider` wires `publishable={page.hasUnpublishedDraft}` and `hasUnpublishedDraft={page.hasUnpublishedDraft}` (`components/raurus-page-provider.tsx:35-48`); `provider.tsx` forwards the new options and `onPublish`; `index.ts` re-exports `PublishHandler`.
     - Adds 3 React tests across 2 files (`hooks/use-raurus-page.test.tsx:569-898`, `components/raurus.test.tsx:373-403`).
   - **`@raurus/server`**:
     - Adds exported `PublishPageResult` and changes `ContentRepository.publishPage` to return `PublishPageResult` with `published: boolean` and nullable `publishedAt` (`database/types.ts:28-57`, `index.ts:11-15`).
     - `memory`, shared `sql`, and `mongo` repositories compare Draft rows to the stored Published snapshot with `placeholdersEqual`; matching snapshots (including both empty) return `published: false` without bumping revision or creating an empty snapshot (`placeholders.ts:120-151`, `database/memory.ts:73-116`, `database/sql.ts:358-413`, `database/mongo.ts:227-277`).
     - Router/schema include `published` in publish responses and `publishedAt: "string | null"` in the output schema (`router.ts:230-241`, `schemas.ts:108-117`).
     - Dashboard copy shifts to “Saved placeholders”, empty-state wording, and the defaults/overrides mental model (`auth/html.tsx:386-505`); existing dashboard test assertions updated (`auth/auth.test.ts:339-358`); 4 new server tests (server no-op API, SQL, memory, Mongo).
   - Examples' README/AGENTS docs describe the new empty/disabled-publish/defaults-overrides UX; `.changeset/draft-publish-dx.md` declares minor bumps for `@raurus/core-ui`, `@raurus/react`, and `@raurus/server`.

Current review state:

- `git diff --shortstat main...draft-publish-dx`: **45 files changed, +1358 / -112**.
- `main` (`cce5a79`) is an ancestor of `draft-publish-dx`; `git merge-base --is-ancestor main draft-publish-dx` exits 0. The branch has no merge commits and no divergence from `main`.
- `draft-publish-dx` has no upstream tracking branch and no remote ref contains `8efdd08`; it appears unpushed. No PR was opened or inspected by this planning pass (release PR #6 remains untouched).
- Working tree after verification is clean apart from this plan file; build artifacts are ignored (`dist/`, `.cloudflare/`, `.next/`, `.vinext/`, `next-env.d.ts`).

## 2. Verification run

All commands were run on `draft-publish-plan` with source identical to `draft-publish-dx` (`8efdd08`). Because `vp run` uses caching, the default commands were repeated with `--no-cache` to confirm the results against current files.

| Command | Result |
| --- | --- |
| `pnpm build` (`vp run --cache -r build`) | Exit 0: `8/8 cache hit (100%), 8/8 successful` (core-ui, server, react, tanstack-start, vinext, 3 examples) |
| `pnpm exec vp run --no-cache -r build` | Exit 0: `8/8 successful` |
| `pnpm check` | Exit 0: `All 162 files are correctly formatted (250ms, 8 threads)`; `Found no warnings, lint errors, or type errors in 91 files (567ms, 8 threads)` |
| `pnpm test` (`vp run --cache -r test`) | Exit 0: `6/6 cache hit (100%), 6/6 successful` |
| `pnpm exec vp run --no-cache -r test` | Exit 0: `6/6 successful`; exact counts below |
| `pnpm --filter @raurus/server typecheck` | Exit 0 (`tsc --noEmit`) |
| `pnpm --filter @raurus/core-ui typecheck` | Exit 0 (`tsc --noEmit`) |
| `pnpm --filter @raurus/react typecheck` | Exit 0 (builds core-ui, then `tsc --noEmit`) |
| `pnpm exec vp run --no-cache -r typecheck` | Exit 0: `6/6 successful` (all five package typechecks; includes core-ui build dependency) |
| `pnpm exec changeset status` | Exit 0: minor bumps listed for `@raurus/core-ui`, `@raurus/react`, `@raurus/server`, `@raurus/tanstack-start`, `@raurus/vinext` |

Exact test counts from the fresh no-cache run:

- **core-ui**: 53 tests across 3 files — unit `src/raurus/raurus.test.ts` 38 tests; storybook `provider.stories.ts` 3 tests + `editable.stories.ts` 12 tests.
- **server**: 68 tests across 9 files — `storage/r2` 3, `storage/s3mini` 7, `database/sql` 6, `storage/local` 4, `database/adapters` 7, `database/local` 2, `server` 21, `raurus` 3, `auth/auth` 15.
- **react**: 31 tests across 4 files — unit `hooks/use-raurus-page` 8 tests + `components/raurus` 8 tests; storybook `provider.stories` 3 + `editable.stories` 12.
- **tanstack-start**: 2 tests across 1 file (`src/server.test.ts`).
- **vinext**: 3 tests across 1 file (`src/server.test.ts`).
- Total: **157 tests passed, 0 failed**.

Notes:

- `pnpm exec changeset status` lists five packages because the workspace already has pending changesets on `main` (including `.changeset/server-side-page-snapshots.md` for `@raurus/tanstack-start` and `@raurus/vinext`, plus other package changesets). This branch adds only `.changeset/draft-publish-dx.md`, which bumps the three packages above. The status output does not attribute bumps per changeset file.
- No standard command failed. All defects below are latent review/correctness/documentation issues not caught by the current test suite, including behaviors reproduced by the targeted probes described in F2, F3, F4, and F5.
- Targeted probes were run with a temporary untracked React browser test file; the file and `.vitest/` output were removed afterwards. No tracked source file was modified for the probes.

## 3. Confirmed findings

### F1. Placeholder tag/type contract is documented as identity, but implementation is id-keyed (branch docs, high)

**Status: confirmed; owner decision required.**

Evidence — branch docs claim changing `id` or target tag/type creates a different Placeholder whose stored content no longer applies:

- `CONTEXT.md:11`
- `docs/adr/0005-draft-published-page-snapshots.md:20`
- `packages/core-ui/AGENTS.md:18`
- `packages/react/AGENTS.md:9,22`
- `.changeset/draft-publish-dx.md:9`

Actual implementation:

- Client placeholder storage is a `Map` keyed only by page-local id; there is no tag/type component (`packages/core-ui/src/raurus/api.ts:185-210,274-300`; `slots/editable.ts:27,65`; React id derivation `packages/react/src/components/editable.tsx:103-139`).
- Server rows are keyed by `(pageId, placeholderId)` and store `Data.type` in the payload (`packages/server/src/database/sql.ts:47-53`, `sql.ts:320-336`; Mongo `{ pageId, placeholderId }` upsert `database/mongo.ts:201-214`; memory map by id `database/memory.ts:39-48`). Duplicate-id warning compares ids only.
- `resolvePlaceholderRender` is type-gated (`packages/core-ui/src/placeholders/data.ts:17-37`): text applies to any non-`img` target (including `<a>`), image applies only to `<img>`, link applies its text to non-`img` targets and `href` only to `<a>`. A stored row remains under the same id, reapplies if the tag changes back, and an incompatible target still ignores the override.
- The Drawer chooses its form and header from the stored `Data.type`, not the current target tag (`slots/drawer.ts:958-966`), so a stale row under a changed tag renders the old form (e.g., a text form for an `<img>` placeholder) and further edits do not visibly apply.

Probe evidence (temporary browser test, removed):

- Stored `link` data on `<p id="hero">` rendered stored text `"Stored link"` into the paragraph.
- Stored `text` data on `<img id="cover">` left the authored `src` untouched while the store still held the text row.

Recommendation: narrow the five docs to describe the actual id-keyed/type-gated behavior (and the stale-row/Drawer consequence) unless the owner chooses enforcement. Enforcing tag/type as part of identity requires a storage/identity change, migration/cleanup behavior for existing rows, and broader server/client tests; it is not a small docs-only fix.

### F2. Authored-only Draft overrides leak into Published view after exiting Edit mode (pre-existing code path, confirmed on branch; high for UX/docs)

**Status: confirmed; branches from a pre-existing `main` behavior, but the branch's new launcher cue and docs make it user-visible; owner decision on scope.**

Evidence:

- `replacePlaceholders` clears the store and, for ids missing from the replacement map (which is the normal Published map for authored-only placeholders), recaptures `readPlaceholderData(part.el, id)` from the current DOM (`packages/core-ui/src/raurus/api.ts:274-300`; `slots/editable.ts:64-75` captured authored defaults only at bind time).
- `useRaurusPage` on leaving Edit mode calls `reloadPublished`, which flushes, fetches `GET /pages/{id}` (Published only), sets `loadState.initialPlaceholders` to that map, and recomputes `hasUnpublishedDraft` from Draft vs Published (`packages/react/src/hooks/use-raurus-page.ts:859-898`). `RaurusPageProvider` passes the new map as `initialPlaceholders`; `RaurusProvider` calls `replacePlaceholders` when its reference changes (`components/raurus-page-provider.tsx:35-48`; `components/provider.tsx:147-157`).
- When an authored-only placeholder was overridden in Draft and saved, the Published map has no entry for it. `replacePlaceholders` recaptures the still-rendered Draft DOM instead of the authored markup.

Probe evidence (temporary browser test, removed): published page `[]`, authored `<h1 id="hero">Welcome</h1>`, entered Edit mode, saved `hero = "Edited"`, exited Edit mode. Result: heading still `"Edited"`, `context.getById("hero")` still `"Edited"`, and `RaurusProvider` state `hasUnpublishedDraft: true` / `publishable: true` — instead of the visitor-facing Published view showing authored `"Welcome"` while the launcher cue announces the saved Draft.

Impact and docs:

- The `main` code paths involved (`replacePlaceholders` and `reloadPublished`) are unchanged by this branch (the diff only adds ref/boolean updates around them), so this is pre-existing on `main`; however `docs/adr/0005-draft-published-page-snapshots.md:22`, `examples/vinext/README.md:19`, `examples/tstart/README.md:31`, `examples/tstart-cf/README.md:19`, and `examples/tstart/AGENTS.md:13` promise `X`/exit reloads Published content. The branch's new “Draft saved — publish to go live” cue makes the mismatch especially visible: outside Edit mode the page shows the unpublished Draft next to a cue saying to publish it.
- Fixing it requires keeping authored defaults separately from the Draft/Published replacements (core-ui or React snapshot) or resetting authored-only DOM from authored props before recapture; it is not just a recapture tweak because core-ui currently stores only one value per id.

### F3. `useRaurusPage.handlePublish` treats malformed/missing response bodies as a successful publish (branch code, high-medium)

**Status: confirmed; owner decision on legacy compatibility.**

Evidence:

- `parseJson` returns `null` for non-JSON bodies (`packages/react/src/hooks/use-raurus-page.ts:77-83`).
- `handlePublish` computes `const changed = !(isRecord(body) && body["published"] === false);` (`use-raurus-page.ts:987-989`). A non-JSON 200, missing body, missing `published`, or invalid `published` value therefore sets `changed = true`.
- For `changed = true`, invalid/missing `placeholders` falls back to `publishedRef.current = new Map(draftRef.current)` and `draftRef.current = new Map(publishedRef.current)`, sets `saveStatus("published")`, clears `dirty`, and returns `true` (`use-raurus-page.ts:989-1025`). No server confirmation is required.
- Existing test `seeds from an SSR snapshot, loads drafts in edit mode, publishes, and reloads published on exit` (`packages/react/src/hooks/use-raurus-page.test.tsx:264-442`) intentionally mocks a publish response without a `published` field (`:326-337`); it currently passes only because of the legacy fallback.

Probe evidence (temporary browser test, removed): posting to `/pages/%2Fabout/publish` returning `200 text/plain "not json"` produced `requestPublish()` resolving `true`, provider state `saveStatus: "published"`, `hasUnpublishedDraft: false`, `publishable: false` — a false success that clears the unpublished cue and dirty state.

Required work: validate response JSON shape (`isRecord`, `published` boolean, valid `placeholders` array via `parsePlaceholderItems`) before mutating `publishedRef`/`draftRef`, clearing `dirty`, or reporting “Published”. Decide and document whether a missing `published` field is rejected (then update the legacy test fixture) or accepted as legacy only when `placeholders` is valid; keep unsupported/malformed bodies out of the “Published” state. Add the missing no-op tests in Task 5.

### F4. Recreating an equivalent `initialSnapshot` object resets Draft tracking (branch code, medium)

**Status: confirmed; code defect in new snapshot-tracking effect.**

Evidence:

- `publishedRef`/`draftRef` initialize from `matchingMap` (`packages/react/src/hooks/use-raurus-page.ts:540-546`), where `matchingMap` is `useMemo` keyed on the snapshot object identity (`:516-522`).
- The new effect `useEffect(..., [loadedSnapshotKey, matchingMap, snapshotKey])` unconditionally sets `publishedRef.current = matchingMap; draftRef.current = new Map(matchingMap)` (`:567-577`). Whenever a parent re-renders `RaurusPageProvider` with a freshly allocated but content-equivalent `initialSnapshot` object, `matchingMap` changes and this effect resets both refs to the Published snapshot, silently forgetting known Draft overrides even though `loadState` still shows the loaded Draft. The state `hasUnpublishedDraft` is not recomputed until a later local change, at which point the comparison uses the reset refs.

Probe evidence (temporary browser test, removed): published snapshot with `hero`/`sub` both `"Published"`; edit mode loads Draft `hero = "DraftOverride"`, `sub = "Published"` (`hasUnpublishedDraft: true`); re-rendering with a new equivalent snapshot object; editing `sub` to `"Temp"` (still `true`), then reverting `sub` to `"Published"` made state `hasUnpublishedDraft: false` and `publishable: false` while `hero` was still `"DraftOverride"` in the store/Draft.

Framework adapters currently pass a stable route-loader snapshot prop, so they may mask this; direct `RaurusPageProvider` consumers passing inline objects are exposed. Fix the reset condition to follow snapshot key/load transitions (or compare values) instead of snapshot object identity, and add a regression test.

### F5. `RaurusEditable` identity edge cases (branch code, medium-low)

**Status: confirmed; small code defects/behavior change.**

1. **Empty `placeholderId=""` splits React and core-ui ids.** `providedId = placeholderId ?? id ?? targetId` is `""`, then `explicitId` becomes `undefined` so React uses `useId()` for `placeholderKey`/`elementId` and warns; but `slotProps.placeholderId` is still passed because the check is `placeholderId !== undefined` (`packages/react/src/components/editable.tsx:103-149`). Core-ui resolves its id with `props.placeholderId ?? part.key`; `"" ?? key` is `""`, so core-ui stores and renders `data-raurus-id=""` under an empty placeholder id while React tracks the generated id.
   - Probe evidence (temporary browser test, removed): `<RaurusEditable placeholderId=""><h1 .../></RaurusEditable>` produced `data-raurus-id=""`, element `id` equal to the generated id, and a placeholder store keyed by `""`. Server `Identifier` requires length >= 1, so saving fails/mismatches.
   - Fix: normalize empty-string ids once before both slot props and React keys (or reject/warn consistently), with a test. `id=""` behaves differently from `placeholderId=""` today.
2. **Passing both `placeholderId` and `id` changed behavior.** `explicitId = placeholderId ?? id ?? targetId` now makes `placeholderId` the slot key and also the rendered DOM `id`; on `main`, `elementId = id ?? placeholderId ?? targetId` let `id` control the element/slot id while `placeholderId` controlled the placeholder key. Confirm/document whether `placeholderId` should win or preserve the previous DOM id behavior; add a test for the chosen contract.
3. **In-place id change does not re-capture React initial data.** `useState` captures `getInitialPlaceholder(placeholderKey)` once (`editable.tsx:119-121`); if a mounted component's `id`/`placeholderId` changes without remounting, the old key's initial data is still applied to the new key. This is pre-existing but conflicts with the new docs saying changing the id creates a different Placeholder; document remount/`key` guidance or reset on key change with a test.

### F6. Draft cue and Publish-enable timing have blind spots and wording mismatches (branch behavior/docs, medium)

**Status: confirmed behavior; UX/owner decisions required.**

Evidence:

- `hasUnpublishedDraft` starts `false` (`use-raurus-page.ts:540`); initial client load sets it `false` (`:642-644`) and snapshot hydration also starts `false`. The Draft endpoint is fetched only while `activeEditMode && loadState.source === "published"` (`:899-904`). Therefore, if the server already has an unpublished Draft from a previous session, the launcher does **not** show “Draft saved — publish to go live” on a fresh visit (or after reload) until the Owner enters Edit mode once and leaves again. After leaving edit mode, `reloadPublished` computes the comparison (`:872-892`) and the cue works (covered by `use-raurus-page.test.tsx:668-898`).
- Local edits flip `hasUnpublishedDraft` to `true` immediately in `handlePlaceholderChange` (`use-raurus-page.ts:930-943`), before the 700ms debounce/autosave completes; `RaurusPageProvider` passes that same value as `publishable` (`raurus-page-provider.tsx:40-41`). Thus Publish is enabled while the Draft is still unsaved; `handlePublish` calls `flushSave()` first (`use-raurus-page.ts:963-971`), so the write order works, but docs say “when Draft has no **stored** changes” / “when no stored draft changes exist” (`CONTEXT.md:49`, `ADR-0005:39`, `.changeset:11`, `packages/react/AGENTS.md:14,23`, example docs).
- Edge: calling `setEditMode(false)` programmatically while a save fails enters `reloadPublished`, catches the failed flush and returns (`use-raurus-page.ts:860-865`), leaving Edit mode off, Draft content rendered, and `hasUnpublishedDraft` true so the launcher cue still says “Draft saved” even though save failed. The Drawer close path avoids this by keeping Edit mode on when `onSave` throws (`raurus.test.ts:890-958`), but programmatic/controlled paths can reach it.

Owner decisions: whether Publish should enable only after a successful save (or keep flush-before-publish), whether to expose Draft presence before Edit mode (snapshot/session flag) or document the cue as “after an edit session”, and exact wording (“Draft saved” vs “has unpublished changes”).

### F7. `publishable` derivation and package boundary are misdescribed (branch docs, medium-low)

**Status: confirmed documentation drift.**

Evidence:

- Core-ui does not compute Draft/Published equality; it only reads the option/state flag with default `true` (`packages/core-ui/src/raurus/types.ts:45-48`, `index.ts:49,65-66,74-75`). `RaurusPageProvider` derives it from `useRaurusPage().hasUnpublishedDraft` (`packages/react/src/components/raurus-page-provider.tsx:40-41`); standalone `RaurusProvider` integrations keep `publishable: true` unless they pass it.
- `docs/adr/0005-draft-published-page-snapshots.md:39` and `.changeset/draft-publish-dx.md:11` describe the Drawer as disabling Publish “when Draft has no stored changes” as if core-ui derived it; `packages/core-ui/AGENTS.md:17` describes the option but not the standalone default/derivation boundary. Clarify that `RaurusPageProvider` derives both flags and standalone core-ui/React provider users must supply them.

### F8. Changeset omits changed public API surface and compatibility impact (branch docs, medium)

**Status: confirmed; owner decision on bump wording.**

Current `.changeset/draft-publish-dx.md` lists behavior but not the public TypeScript/API contract changes a reviewer needs:

- `@raurus/core-ui`: new exported `PublishHandler`; `RaurusOptions.onPublish` type change (`() => boolean | void | Promise<boolean | void>`); new `publishable`/`hasUnpublishedDraft` options and required `RaurusState` fields; `RaurusApi.requestPublish(): Promise<boolean>` (was `Promise<void>`); `raurus` primitive option/state surface.
- `@raurus/react`: `UseRaurusPageResult.handlePublish(): Promise<boolean>` (was `Promise<void>`); new `hasUnpublishedDraft` result field; `RaurusProvider` forwards `publishable`/`hasUnpublishedDraft` and `onPublish`; `RaurusEditable` dev warnings/identity behavior changes (F5).
- `@raurus/server`: new exported `PublishPageResult`; `ContentRepository.publishPage` returns `Awaitable<PublishPageResult>` instead of `Awaitable<PublishedPageSnapshot>` — this is a source-breaking contract change for custom repository implementations, which must add `published: boolean` and support nullable `publishedAt`; publish response schema adds `published: boolean` and changes `publishedAt` to `string | null` (OpenAPI output change).

The changeset says `minor` for all three packages (current package versions are `0.0.0`). Owner should confirm minor is appropriate and whether the `ContentRepository` change needs a migration note; the changeset should enumerate the public types/signatures or explicitly state additive/existing-behavior scope.

### F9. ADR-0005 / AGENTS / examples accuracy drift (branch docs, medium-low)

Beyond F1/F2/F6/F7, the branch's new ADR and edited docs contain these verified inaccuracies:

- `docs/adr/0005-draft-published-page-snapshots.md:21` says existing Placeholder rows bootstrap into Published revision 1 once across **memory**, SQL, D1, Turso, Postgres, and Mongo adapters with marker `published_bootstrap_v1`. Memory has no bootstrap and no marker; SQL adapters have `bootstrapPublished` + `raurus_meta` (`database/sql.ts:215-261`), Mongo has `bootstrapPublished` + marker (`database/mongo.ts:101-149`). `packages/server/AGENTS.md:51` also says “Memory and Mongo adapters mirror published snapshots and bootstrap” (pre-existing wording, edited in this branch).
- `docs/adr/0005-draft-published-page-snapshots.md:20` says omitted ids fall back only to a per-mount generated id in development with a warning, and duplicate ids on a Page warn in development. Implementation: React `useId()` fallback is used in every environment, warning is development-only (`packages/react/src/components/editable.tsx:103-149`); duplicate-id warnings exist only for explicit ids through the React `RaurusProvider` registry, not for core-ui `<raurus-editable>` elements or generated ids. The core-ui AGENTS wording should distinguish React warnings from core-ui element behavior.
- `docs/adr/0005-draft-published-page-snapshots.md:30` says framework wrappers forward session `Set-Cookie` headers. TanStack Start's loader does (`packages/tanstack-start/src/server.ts`); the Vinext RSC root layout cannot mutate response cookies during render and uses `loadRaurusVinextSnapshot`, with `loadRaurusVinextSnapshotResult` for route handlers/actions (see `packages/vinext/AGENTS.md`). Qualify the claim.
- `docs/adr/0005-draft-published-page-snapshots.md:22` and examples README/AGENTS say leaving Edit mode reloads Published content; F2 shows this is false for authored-only overrides. Align after deciding F2.
- `docs/adr/0005-draft-published-page-snapshots.md:18` calls publish “atomically replaces”; validation runs in the router before repository `publishPage`, which then re-reads Draft rows (`router.ts:222-230`; `database/sql.ts:358-413`; `mongo.ts:227-277`), and `validateDraftForPublish` runs before the no-op equality check. Two consequences: concurrent changes between validation and publish are outside a single transaction (pre-existing last-write-wins caveat), and a no-op publish can return `400` if the already-Published snapshot references a local asset no longer ready/allowed even though no write would occur. Decide whether to document/accept or reorder validation after a repository no-op check; add tests if behavior changes.
- `packages/react/AGENTS.md:14` says “there is no explicit `pageId` option”, but `UseRaurusPageOptions.pageId` exists (`hooks/use-raurus-page.ts:427-434`) and the next bullet (`AGENTS.md:24`) mentions it. This is pre-existing stale text in a file the branch edited; fix it while editing.

### F10. Test coverage gaps (confirmed, medium-low)

New tests added by the branch are:

- core-ui: 3 tests (`raurus.test.ts:607,655,678`) + existing save-status assertion updated (`:922-924`).
- React: **3 tests across 2 files** — hook `569` and `668` (2 tests), component `373` (1 test). The previous draft said “2 new test cases across 2 files”; that is wrong.
- server: 4 new tests — `server.test.ts:220` (API no-op), `adapters.test.ts:175` (Mongo), `adapters.test.ts:275` (memory), `sql.test.ts:161` (SQLite); dashboard copy assertions were added to the existing login/dashboard test (`auth/auth.test.ts:339-358`), not a new test.

Missing tests/assertions that should be added with these fixes:

- **React hook publish no-op**: no direct test of `handlePublish`/`requestPublish` receiving `published: false` for (a) empty page `{ revision: 0, publishedAt: null, published: false, placeholders: [] }` and (b) unchanged existing snapshot with non-empty placeholders. Assert resolved `false`, `saveStatus` does not become `"published"` (idle after flush), `hasUnpublishedDraft`/`publishable` remain correct, published ref refreshes, no revision bump assumed.
- **React publish hardening**: malformed JSON, missing `published`, non-boolean `published`, invalid/missing `placeholders`, and the legacy missing-`published` decision (update or retain the mock at `use-raurus-page.test.tsx:326-337` deliberately); ensure dirty/cue are not cleared on invalid responses.
- **React draft lifecycle**: snapshot object recreation regression (F4); authored-only exit preview (F2); pre-existing server Draft not showing a cue until edit mode (F6) plus chosen behavior; programmatic `setEditMode(false)` with failed save (F6).
- **React `RaurusEditable` identity**: empty `placeholderId=""`; both `placeholderId` and `id`; target child id and dynamic id/remount expectation; production-mode suppression of warnings. The only warning test (`components/raurus.test.tsx:373-403`) covers development presence and restores `console.warn` in `finally`; it does not test `isDev()` false. `isDev` checks `process.env.NODE_ENV` first, then `import.meta.env?.DEV/MODE` (`react/src/dev.ts`); fresh production example builds compiled the fallback to `false` (inspected `examples/vinext`/`examples/tstart` client chunks), so no production regression was observed, but the unit branch is untested.
- **Core UI / server**: type-change behavior (F1); `publishable`/`hasUnpublishedDraft` standalone defaults and `onPublish` absent + `publishable` false footer behavior; optional Storybook/visual coverage for the launcher cue; server equality coverage for image/link content, order-independent Draft rows (rows inserted in different order), and equality-helper edge cases; publish after deleting Draft rows to empty; wrapper delegation note (D1/Turso/Postgres/local all delegate to `createSqlRepository`, verified at `database/{d1,turso,postgres,local}.ts`; no separate wrapper publish implementation exists, so shared SQL coverage is sufficient unless a wrapper test is wanted for regression detection).

### F11. Low-priority cleanup/risks (confirmed code, optional scope)

- **Duplication**: `samePlaceholderData` has three copies (`core-ui/src/placeholders/data.ts:89-114`, `react/src/hooks/use-raurus-page.ts:140-157`, `server/src/placeholders.ts:120-137`), and server also has `placeholdersEqual` (`server/src/placeholders.ts:139-151`). They currently agree on text/image/link fields; drift risk only. Optional: export/share the core-ui helper with React; server should stay independent. Do not block merge.
- **`placeholdersEqual` duplicate-id edge**: it compares length and maps right by id (`server/src/placeholders.ts:139-151`). Repository uniqueness normally prevents duplicates, but adding a `rightById.size !== right.length` guard and direct unit tests for order/image/link/duplicate inputs is cheap hardening.
- **Corrupt stored Published snapshot**: SQL `publishPage` now parses the existing snapshot before overwriting (`sql.ts:368-386`), as does Mongo (`mongo.ts:231-247`); on `main` a corrupt existing snapshot could be overwritten because only `revision` was read. Now parsing throws and blocks repair. Decide whether to tolerate/repair or accept/document; add a test if handled.
- **No-op validation ordering / concurrency** (see F9): `router.ts:224-230` validates before repository equality; concurrent publish revision increments are read-then-write (last-write-wins already in ADR consequences and roadmap). Decide whether to document these as accepted limits or address ordering.
- **Dashboard counts**: `listPages` counts Draft rows for the “Saved placeholders” label even for published-only Pages whose Draft rows were deleted (memory `:17-31`, SQL `:281-312`, Mongo `:168-193`), so a published snapshot can show count `0`. Not introduced by this branch; decide if wording/behavior needs follow-up.
- **Internal exports**: `RaurusPlaceholderRegistryContext`/`RaurusPlaceholderRegistry` are exported from `components/provider.tsx` for relative import by `editable.tsx` but not re-exported from the package entry; confirm they remain internal or document if intended public.
- **Pre-existing `RaurusEditable` stale initial snapshot on in-place id change** (F5) and `react/AGENTS.md` stale `pageId` line (F9) can be handled opportunistically while touching those files.

## 4. Corrections to the previous draft (`c2efeb4`)

The earlier draft was directionally correct on all six gaps (changeset/API surface, publish response hardening, test coverage, tag/type contract, `publishable` boundary, duplication/timing) and its verification counts match this audit. The following points were corrected or expanded:

- **Test accounting**: React adds **3** tests across 2 files (2 hook + 1 component), not 2; server adds **4** tests (plus assertions in an existing auth test), not just “dashboard copy”; build/test default runs were cache hits and were re-run with `--no-cache` to confirm the same results.
- **Changeset status**: it reports 5 packages because of pre-existing workspace changesets; this branch's file bumps 3 packages. The previous wording “alongside pending changesets for the adapters” was incomplete (other package changesets also exist, including adapters `server-side-page-snapshots`).
- **Tag/type contract**: the previous draft identified the id-keyed mismatch and the link-to-`<p>`/text-to-`<img>` examples accurately, but missed the stale-row reappearance, the Drawer rendering the stored type for a changed target (stranding edits), and the exact list of affected docs (`CONTEXT.md`, ADR-0005, both package AGENTS, changeset, plus server AGENTS/ADR bootstrap claims).
- **New confirmed defects not in the previous draft**: F2 authored-only exit preview leak (pre-existing code path exposed by the branch), F3 malformed/missing publish response false success (previous draft had this as an open design question; now reproduced), F4 snapshot object identity reset, F5 empty/dual-id `RaurusEditable` edge cases, F6 initial cue blind spot/timing/failed-flush edge, F9 ADR bootstrap/warning-scope/Set-Cookie/no-op validation inaccuracies.
- **Previous draft claims not re-verified**: the “`pnpm --filter vinext-example build` fails before `pnpm build` due to missing core-ui dist” note is omitted because it was not re-run and is environment-order dependent; the branch is confirmed unpushed by local refs, but PR status was not queried (no GitHub/network action was taken).
- **Task ordering**: the previous Task 1-6 structure is preserved conceptually but split so correctness fixes (exit preview, publish response, snapshot reset, id normalization) come before documentation/changeset polish and final verification; tasks below name exact files and acceptance tests.

## 5. Ordered implementation tasks

### Task 1 (P0): Fix authored-only Draft leakage on leaving Edit mode (F2)

**Owner decision first**: fix in this branch (recommended if keeping the “`X` reloads Published content” docs and the new cue preview) or defer and narrow docs/claim. Do not let the branch claim Published reload while this is broken.

Files:

- `packages/core-ui/src/raurus/api.ts` (`replacePlaceholders`, capture/authored-default retention)
- `packages/core-ui/src/raurus/slots/editable.ts` (if authored defaults are recorded at capture)
- `packages/react/src/hooks/use-raurus-page.ts` (`reloadPublished`/draft refs if needed)
- `packages/core-ui/src/raurus/raurus.test.ts`
- `packages/react/src/hooks/use-raurus-page.test.tsx`
- After behavior is fixed, align: `docs/adr/0005-draft-published-page-snapshots.md:22,39`, `examples/vinext/README.md:19`, `examples/tstart/README.md:31`, `examples/tstart-cf/README.md:19`, `examples/tstart/AGENTS.md:13`.

Work:

- Preserve each placeholder's authored default separately from Draft/Published overrides (or restore authored DOM before recapture) so `replacePlaceholders(publishedMap)` restores authored content for ids absent from Published instead of reading the Draft DOM.
- Ensure entering Edit mode still loads saved Draft overrides; exiting still shows the Published page plus authored defaults; saved Draft overrides remain in the Draft and `hasUnpublishedDraft` remains true with the cue.

Acceptance criteria:

- Authored-only probe: published `[]`, authored `<h1>Welcome</h1>`, save `hero = "Edited"`, `exitEditMode()` → heading/store render `"Welcome"`, state `hasUnpublishedDraft: true`/`publishable: true`, cue visible; re-entering Edit mode loads `"Edited"`.
- Mixed page with one Published placeholder and one authored-only placeholder restores both correctly on exit (no Draft value leaks for missing ids).
- Existing capture/replace tests pass; new regression tests fail before the fix and pass after.
- Docs/examples only claim `X` reloads Published content once behavior matches.

Verification: `pnpm --filter @raurus/core-ui test && pnpm --filter @raurus/react test && pnpm check`.

### Task 2 (P0): Settle Placeholder identity/tag-type contract and align docs (F1, F9 doc items)

Files:

- `CONTEXT.md:11`
- `docs/adr/0005-draft-published-page-snapshots.md:20-21,22,30,39`
- `packages/core-ui/AGENTS.md:17-20`
- `packages/react/AGENTS.md:9,14,22-24`
- `packages/server/AGENTS.md:51,66`
- `.changeset/draft-publish-dx.md:9,11`
- Tests if enforcement chosen: `packages/core-ui/src/placeholders/data.ts`, `packages/core-ui/src/raurus/raurus.test.ts`, `packages/react/src/components/editable.tsx`/`provider.tsx`, `packages/react/src/components/raurus.test.tsx`, `packages/server/src/placeholders.ts`/`database/*`, server tests; plus a migration decision for existing rows.

Work:

- Owner chooses: (A) docs-only narrowing (recommended for this polish branch) or (B) enforcement that treats target tag/type as part of identity.
- For (A), state precisely: storage/identity is page-local `id`; changing `id` switches Placeholder row; changing target tag/type leaves the old row keyed by id, type-gates rendering per `resolvePlaceholderRender` (text non-`img`, image `img`, link text non-`img`/href `a`), may reappear if the tag returns, and the Drawer continues editing the stored `Data.type` (e.g., text form on an `img`). Remove every “different Placeholder whose stored content no longer applies” claim.
- Fix ADR-0005 accuracy: remove memory from bootstrap list (SQL/D1/Turso/Postgres/local and Mongo only; marker `published_bootstrap_v1` exists for SQL/Mongo); scope generated-id warning/fallback to React `RaurusEditable` in all environments with dev-only warning and duplicate warning only for explicit React ids; qualify Vinext `Set-Cookie` forwarding; state models accurately for `publishable` derivation (F7) and F2/F6 decisions.
- Fix `packages/react/AGENTS.md:14` stale “there is no explicit `pageId` option” (option exists at `use-raurus-page.ts:433`), and keep examples/docs wording aligned with final behavior.
- If (B), define save behavior for same-id/different-type (reject vs replace), update server/client storage keys or validation, add tests for text→image and link→paragraph, and document migration/cleanup; do not ship without owner sign-off.

Acceptance criteria:

- All changed docs state one consistent, implementation-accurate contract; no sentence claims behavior the code does not enforce.
- If (B), server and React tests cover same-id text→image and link→text/link→paragraph transitions and stale rows.
- ADR-0005 bootstrap/warning/Set-Cookie/validation statements match actual adapter/client code.
- `.changeset/draft-publish-dx.md` uses the final contract wording.

Verification: `pnpm check`; `pnpm --filter @raurus/core-ui test`; `pnpm --filter @raurus/react test`; `pnpm --filter @raurus/server test` (if server changed).

### Task 3 (P1): Fix `RaurusEditable` id normalization and precedence edge cases (F5)

Files:

- `packages/react/src/components/editable.tsx`
- `packages/react/src/components/provider.tsx` (only if registry behavior changes)
- `packages/core-ui/src/raurus/slots/editable.ts` (only if shared normalization belongs in core-ui)
- `packages/react/src/components/raurus.test.tsx`

Work:

- Normalize empty-string `placeholderId` (and `id`/target id) once so slot props, placeholder key, and generated fallback all use the same effective id; either omit empty `placeholderId` from `slotProps` or reject/warn consistently so core-ui never receives `""` while React uses `useId()`.
- Decide and test combined `placeholderId` + `id`: either preserve `main`'s separate DOM `id` vs placeholder key behavior or keep placeholderId-wins and document the behavior change in the changeset/AGENTS.
- Address in-place id change (`useState` initial data capture at `editable.tsx:119-121`): document key/remount requirement or reset/re-capture safely; add a regression test for chosen behavior.
- Keep development warnings dev-only; do not duplicate warnings in core-ui unless intentional.

Acceptance criteria:

- `placeholderId=""` test asserts no `data-raurus-id=""` placeholder and a single consistent id in React/core-ui (or explicit rejection), with warning behavior defined.
- Both-props test locks chosen precedence; target child id still works.
- Dynamic id test/remount guidance covers stale `initialData` risk.
- Existing warning test asserts exactly one missing-id warning and one duplicate warning per pair; no leaked `console.warn` state.

Verification: `pnpm --filter @raurus/react test && pnpm --filter @raurus/react typecheck && pnpm --filter @raurus/core-ui test`.

### Task 4 (P0/P1): Harden React publish response handling and add no-op tests (F3, F10)

Files:

- `packages/react/src/hooks/use-raurus-page.ts`
- `packages/react/src/hooks/use-raurus-page.test.tsx`
- If compatibility rule is public: `packages/react/AGENTS.md`, `docs/adr/0005-draft-published-page-snapshots.md`, `.changeset/draft-publish-dx.md`

Work:

- Validate the publish response before mutating refs/state: require JSON object, `published` boolean (or explicit legacy rule for missing field), and a valid `placeholders` array (`parsePlaceholderItems`); if response is `published: false`, refresh `publishedRef` only from valid placeholders and leave `draftRef`/save/dirty semantics coherent; if invalid/malformed 200, do not mark `"published"`, do not clear dirty/cue, and throw a descriptive error or return a conservative failure per owner decision.
- Decide legacy compatibility: existing test fixture at `use-raurus-page.test.tsx:326-337` omits `published`. Either keep accepting missing `published` as `true` only when `placeholders` is valid (document it) or update the fixture/tests and treat missing as invalid.
- Add tests:
  - Empty page no-op response `{ pageId, placeholders: [], revision: 0, publishedAt: null, published: false }`: `requestPublish`/`handlePublish` resolves `false`; state `saveStatus` not `"published"` (idle after flush); `hasUnpublishedDraft`/`publishable` false; dirty remains false; no revision/draft corruption.
  - Existing equal snapshot no-op response with non-empty placeholders: resolves `false`, `publishedRef` matches server snapshot, `draftRef` remains coherent, status idle, cue/publishable state correct, failed/unchanged does not clear unrelated unpublished state.
  - Malformed 200 responses (non-JSON, missing `published`, non-boolean `published`, invalid/missing `placeholders`): never report Published or clear unpublished Draft indicator; returned/thrown behavior matches documented choice.
- Consider extracting a small `parsePublishResponse` helper to keep `handlePublish` readable; keep error messages user-actionable for the Drawer.

Acceptance criteria:

- The hook never treats a malformed/missing response as a written revision or clears the unpublished cue falsely.
- New no-op tests exercise both empty and existing-snapshot responses and fail on the old `changed` logic for malformed cases.
- Existing legacy-response test is updated or explicitly retained with the compatibility decision documented.

Verification: `pnpm --filter @raurus/react test && pnpm --filter @raurus/react typecheck && pnpm --filter @raurus/server test` (if response contract tests added).

### Task 5 (P1): Fix snapshot-tracking reset and settle draft/cue timing decisions (F4, F6, F7)

Files:

- `packages/react/src/hooks/use-raurus-page.ts`
- `packages/react/src/components/raurus-page-provider.tsx`
- `packages/react/src/hooks/use-raurus-page.test.tsx`
- If cue-before-edit or timing behavior changes: `packages/core-ui/src/raurus/slots/launcher.ts`/`drawer.ts`, `packages/core-ui/AGENTS.md`, `packages/react/AGENTS.md`, ADR, changeset, examples docs.

Work:

- Fix the new snapshot ref effect (`use-raurus-page.ts:567-577`) so equivalent recreated `initialSnapshot` objects do not reset `publishedRef`/`draftRef`; bind resets to snapshot key/load transitions or value comparison. Add the two-placeholder recreate regression test from F4.
- Owner decides:
  - whether Publish should wait for a successful save before enabling (`hasUnpublishedDraft` currently flips on local change at `:930-943`); if keeping flush-before-publish, change docs from “stored changes” to “unpublished changes” and add a test that publish flushes first;
  - whether to expose Draft presence before entering Edit mode (so a returning owner sees the cue immediately; would require a snapshot/session field or documented limitation) or document that the cue appears after an edit session;
  - programmatic exit/save-failure behavior: ensure `setEditMode(false)` failure cannot leave a false “Draft saved” cue, or document/guard it.
- Keep `publishable` derivation in `RaurusPageProvider`; clarify standalone `RaurusProvider` users must pass flags (Task 6 docs).

Acceptance criteria:

- Recreating an equivalent snapshot object preserves known Draft overrides and `hasUnpublishedDraft`; regression test passes.
- Chosen timing/cue behavior is covered by React hook/core-ui tests and docs/changeset agree (no “stored” claim for unsaved local edits unless behavior changes to wait for save).
- `handlePublish` flush-before-publish remains covered; direct `setEditMode(false)` failure test added if behavior changes.

Verification: `pnpm --filter @raurus/react test && pnpm --filter @raurus/react typecheck && pnpm --filter @raurus/core-ui test`.

### Task 6 (P1/P2): Complete changeset, public API and package-boundary docs (F7, F8, F9)

Files:

- `.changeset/draft-publish-dx.md`
- `packages/core-ui/AGENTS.md`
- `packages/react/AGENTS.md`
- `packages/server/AGENTS.md`
- `docs/adr/0005-draft-published-page-snapshots.md`
- `CONTEXT.md` / examples README/AGENTS only if needed to align final wording
- Optional type doc comments in `packages/core-ui/src/raurus/types.ts`, `packages/react/src/hooks/use-raurus-page.ts`, `packages/server/src/database/types.ts`

Work:

- Expand the changeset to name every changed public type/signature/behavior from F8, including `PublishPageResult`, `PublishHandler`, option/state fields, `requestPublish`/`handlePublish` return types, nullable `publishedAt`, `published`, `RaurusEditable` behavior/warnings, and `ContentRepository.publishPage` return contract; confirm minor bump level and migration note for custom repository implementers.
- State the core-ui/React boundary clearly: `publishable` and `hasUnpublishedDraft` are caller-supplied options/states defaulting to `true`/`false` in core-ui; `RaurusPageProvider` derives both from `useRaurusPage().hasUnpublishedDraft`; standalone `RaurusProvider` integrations must supply them; Drawer Publish button also requires an `onPublish` handler (`canPublish()`).
- Apply ADR/AGENTS fixes from F9/F6/F2 decisions, including bootstrap scope, warning scope, Vinext cookie nuance, no-op validation ordering/concurrency wording, and updated dashboard/example wording.
- Keep release PR #6 held; do not touch workflow files/version bumps.

Acceptance criteria:

- `pnpm exec changeset status` exits 0 and the branch changeset lists the intended three packages with accurate prose (workspace aggregate may still list five due pre-existing changesets).
- Package/app AGENTS docs match code behavior and root conventions; ADR has no unimplemented claims.
- `git diff main...HEAD -- .changeset packages docs` review shows only intended docs/API notes; release workflow untouched.

Verification: `pnpm exec changeset status`; `pnpm check`; `git diff --check`; targeted `rg` for “tag/type”, “stored draft changes”, “bootstrap”, “pageId option”.

### Task 7 (P2): Remaining test hardening and optional cleanup (F10, F11)

Files:

- `packages/react/src/components/raurus.test.tsx` (production warning suppression; both-props warnings if applicable)
- `packages/react/src/hooks/use-raurus-page.test.tsx` (draft lifecycle/cue tests from Task 5)
- `packages/core-ui/src/raurus/raurus.test.ts` (mismatch/Drawer behavior, standalone `publishable`/`onPublish` edge)
- `packages/core-ui/src/placeholders/data.ts` / `packages/react/src/hooks/use-raurus-page.ts` (optional shared helper)
- `packages/server/src/placeholders.ts` and server tests (`placeholdersEqual` image/link/order/duplicate guard; corrupt-snapshot/no-op validation edge; adapter delegation note)

Work:

- Add production-path warning suppression test (override `process.env.NODE_ENV`/environment as feasible or refactor `isDev` with an injectable path; keep console restoration in `finally`).
- Add the missing tests listed in F10/F1/F2/F3/F4/F5/F6; rely on shared SQL repository tests for D1/Turso/Postgres/local wrappers and state that in the PR (or add one wrapper-level assertion if touching wrapper code).
- Optional: deduplicate `samePlaceholderData` between core-ui and React (export from core-ui) now or defer; do not create a server→core-ui dependency. Add `rightById.size !== right.length` guard and direct equality table tests if touching server helpers.
- Decide corrupt published snapshot handling and no-op validation order (F9/F11); if changed, add tests; otherwise document accepted behavior in ADR/AGENTS.
- Optional Storybook/visual check for the launcher cue and disabled Publish (not a merge blocker unless visual review requires it).

Acceptance criteria:

- Added tests cover both dev and production warning branches without leaking globals.
- Server tests assert exact `published`, `revision`, `publishedAt` values for new cases; image/link/order equality covered.
- Any added/changed code stays within established patterns; no `main`/release workflow changes.

Verification: `pnpm --filter @raurus/react test && pnpm --filter @raurus/core-ui test && pnpm --filter @raurus/server test`.

### Task 8 (P0 final gate): Final review and landing

Files: no new product changes beyond review fixes from Tasks 1-7 and this plan document (if retained).

Work:

- Run full CI-equivalent commands from a clean install/cache-disabled state, in order:
  1. `pnpm exec vp run --no-cache -r build` (or `pnpm build`)
  2. `pnpm check`
  3. `pnpm exec vp run --no-cache -r test` (or `pnpm test`)
  4. `pnpm exec vp run --no-cache -r typecheck` (or individual package typechecks)
  5. `pnpm exec changeset status`
- Walk `git diff main...draft-publish-dx` (plus the review-fix commits) against the acceptance criteria above; confirm no unrelated files, no release workflow changes, and no `main` changes.
- Confirm owner decisions from section 7 are recorded in the PR/plan notes.
- Only after owner approval: push the feature branch and open a normal feature PR against `main` with the release PR #6 hold stated in its body. Do not merge, version, or publish; do not touch the release PR, `main`, or the existing `draft-publish-dx` worktree as part of this planning task.

Acceptance criteria:

- All five commands exit 0 with exact test counts recorded in the PR; fresh no-cache results match cached results.
- PR diff is scoped to the two base commits plus review fixes (and this plan document if kept in branch).
- Release PR #6 remains untouched and release work remains out of scope.

Verification: `pnpm exec vp run --no-cache -r build && pnpm check && pnpm exec vp run --no-cache -r test && pnpm exec vp run --no-cache -r typecheck && pnpm exec changeset status`.

## 6. Risks and watch items

- **Release PR #6 / branch hygiene**: any accidental changes to workflows, versions, `main`, or `draft-publish-dx` would violate the hold; this planning task only commits `docs/plans/draft-publish-dx.md` on `draft-publish-plan`.
- **Scope creep**: F2 and the corrupt-snapshot/no-op-validation cases are pre-existing `main` behaviors. Fixing them in this branch expands review surface; deferring F2 requires narrowing docs and accepting a visible Draft preview bug after exit. Owner must choose explicitly.
- **Identity enforcement migration**: choosing F1 option B changes stored-row identity/cleanup; existing Draft/Published rows keyed by old ids could become orphaned or need rewrite.
- **API compatibility**: changing `ContentRepository.publishPage` return shape affects custom repositories; changing `handlePublish`/`requestPublish` return types is source-compatible for callers ignoring results but not for mocks/subclasses/strict handlers; publish response `published` is additive for old clients but old servers omit it (react compatibility decision).
- **Server semantics**: no-op publish validation happens before equality check; SQL/Mongo parse existing snapshots before overwrite; publish revision increment is read-then-upsert without conflict checks (last-write-wins, already deferred in ADR/roadmap). Document or decide before claiming “atomic”/“always no-op” guarantees.
- **Documentation drift**: the branch changes `CONTEXT.md`, ADR-0005, three package AGENTS, three example AGENTS, three example READMEs, and the changeset; all must reflect the final F1/F2/F6/F7 decisions in one pass.
- **Browser test environment**: core-ui/react unit projects use Playwright Chromium and `--no-cache` runs are slower; run them before final handoff and do not commit temporary probe files/`.vitest` output.

## 7. Decisions needed from the owner

1. **F2 authored-only exit preview**: fix the pre-existing Published-preview leak in this branch (recommended if docs keep “`X` reloads Published content”) or defer and narrow docs/cue? Task 1.
2. **F1 Placeholder tag/type contract**: docs-only narrowing (recommended) or enforce target tag/type as identity with server/client migration and tests? Task 2.
3. **F3 publish response compatibility**: reject missing/malformed `published`/`placeholders`, or accept missing `published` as legacy `true` only when `placeholders` is valid? Existing fixture at `use-raurus-page.test.tsx:326-337` omits `published`. Task 4.
4. **F6 draft cue / timing semantics**: keep enabling Publish on unsaved local edits with flush-before-publish, or wait for a successful save? Should a returning owner see the unpublished-Draft cue before entering Edit mode (requires extra snapshot/session data) or is “after an edit session” acceptable? What should happen on programmatic exit with a failed save? Task 5.
5. **F5 `RaurusEditable` precedence**: should `placeholderId` always override `id` for DOM/slot identity (current branch behavior) or preserve `main`'s separation when both are provided? How should empty strings and in-place id changes be handled? Task 3.
6. **F8 changeset/bump**: confirm minor bumps for all three packages and whether `ContentRepository.publishPage`'s changed return contract needs a migration note or different versioning treatment. Task 6.
7. **F9/F11 server semantics**: accept/document no-op validation ordering, corrupt-snapshot parse failure, and read-then-upsert publish concurrency, or address them in this branch? Task 7.
8. **Optional cleanup/public docs**: deduplicate `samePlaceholderData` now or defer; are internal AGENTS/ADR docs sufficient for the new public options/response field, or is a user-facing docs page required before merge? Tasks 6-7.
9. **Release coordination**: `.changeset/draft-publish-dx.md` is kept as feature work for the eventual unheld release; release PR #6 stays untouched and versioning/publishing is out of scope for this plan.

## 8. Explicitly out of scope

- Release PR #6 (intentionally on hold), Version Packages updates, `changeset publish`, npm trusted-publisher setup, changelog generation, tags, and release workflow changes.
- Implementation edits in this planning task (only `docs/plans/draft-publish-dx.md` is modified and committed on `draft-publish-plan`).
- Any edits to `main`, the existing `/Users/rh/orca/workspaces/raurus/draft-publish-dx` worktree, or other worktrees.
- Pushing branches or opening PRs from this planning task.

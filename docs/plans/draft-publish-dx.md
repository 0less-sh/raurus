# Draft-publish-dx landing plan

Status: planning only. This document does not implement the remaining work.

Branch under review: `draft-publish-dx` at `8efdd08` (2 commits ahead of `main` at `cce5a79`).
Plan branch: `draft-publish-plan`, which sits on top of `draft-publish-dx` in this worktree.
Written: 2026-12-23.

> Release PR #6 is intentionally on hold. This plan excludes all release work: do not touch the
> release PR, `changeset-release/main`, version bumps, changelog generation, npm publishing, or
> release workflow configuration. The `.changeset/draft-publish-dx.md` file in this branch is
> ordinary feature work and is reviewed here only for correctness.

## Summary of what draft-publish-dx changes

`draft-publish-dx` builds on the draft/publish snapshot work already on `main` and adds two commits:

1. `1ec9556` — `docs: record draft/published domain model and ADR-0005`
   - Updates `CONTEXT.md` with the Page, Draft, Published page, Save, Publish, Page snapshot,
     Authored content, Capture, Launcher, and Owner/Admin vocabulary.
   - Adds `docs/adr/0005-draft-published-page-snapshots.md`, documenting the whole-page published
     snapshot, no-op Publish semantics, stable placeholder ids, authored-content capture, public
     reads, and framework snapshot adapters.
   - Marks ADR-0003 §4's direct-to-live save model as superseded by ADR-0005.
   - Updates `docs/agents/domain.md` and `docs/roadmap.md` (removes draft/published versions from
     the roadmap and links ADR-0005).

2. `8efdd08` — `feat: polish authored-content and draft/publish UX`
   - **`@raurus/core-ui`**: adds `publishable` (default `true`) and `hasUnpublishedDraft`
     (default `false`) options/state; `onPublish`/`requestPublish` can report a no-op with `false`;
     the Drawer disables Publish with “Nothing to publish yet” when `publishable` is false, shows
     “Draft saved” vs “Published” vs no-op status, and the launcher shows an owner-only
     “Draft saved — publish to go live” cue when `hasUnpublishedDraft` is true; styles the cue and
     disabled buttons; updates `packages/core-ui/AGENTS.md`.
   - **`@raurus/react`**: warns in development when `RaurusEditable` has no explicit stable
     id/placeholderId (or target child `id`) and when duplicate explicit ids appear within one
     `RaurusProvider`; adds `src/dev.ts`/`src/env.d.ts`; `useRaurusPage` tracks whether the known
     Draft differs from the Published page, handles Publish responses' `published` boolean, and
     returns `hasUnpublishedDraft`; `RaurusPageProvider` wires `publishable` and
     `hasUnpublishedDraft`.
   - **`@raurus/server`**: `publishPage` becomes a no-op when Draft rows equal the Published page
     (including both empty), returning the existing snapshot with `published: false` without
     bumping revision, or `{ revision: 0, publishedAt: null, published: false }` when nothing was
     ever published; all in-repo repositories (memory, shared SQL, Mongo) implement the same
     semantics; the router/schema expose `published` and nullable `publishedAt`; dashboard copy shifts
     to “Saved placeholders” and the defaults/overrides mental model.
   - Examples' README/AGENTS docs describe the updated UX; `.changeset/draft-publish-dx.md` lists
     minor bumps for `@raurus/core-ui`, `@raurus/react`, and `@raurus/server`.
   - Adds tests in core-ui (3), React (2 new test cases across 2 files), server (no-op publish API,
     SQL/memory/Mongo repository parity, dashboard copy) and updates existing expectations.

Current review state:
- 45 files changed, +1358/-112 across two commits.
- `main` (`cce5a79`) is an ancestor of `draft-publish-dx`; no merge conflicts are present today.
- Branch is unpushed and has no PR.
- Existing work is uncommitted only in the sense that the plan document is added on
  `draft-publish-plan`; no code or other files were changed by this planning pass.

## Verification run on this worktree

All commands were run against `draft-publish-plan` at `8efdd08` (plus this plan file):

| Command | Result |
| --- | --- |
| `pnpm build` | Pass: 8/8 package/example builds (core-ui, server, react, vinext, tanstack-start, three examples) |
| `pnpm check` | Pass: 162 files formatted; no lint or type warnings/errors in 91 files |
| `pnpm test` | Pass: 6/6 run tasks; server 68 tests (9 files), core-ui 53 tests (3 files), react 31 tests (4 files), vinext 3 tests, tanstack-start 2 tests |
| `pnpm --filter @raurus/server typecheck` | Pass |
| `pnpm --filter @raurus/core-ui typecheck` | Pass |
| `pnpm --filter @raurus/react typecheck` | Pass |
| `pnpm exec changeset status` | Pass: recognizes minor bumps for `@raurus/core-ui`, `@raurus/react`, `@raurus/server` (alongside pending changesets for the adapters) |
| `pnpm --filter vinext-example build` (before `pnpm build`) | Expected failure: `@raurus/react` dist was not built yet; passed after `pnpm build` |

No failing tests were found. The remaining work below is review hardening, test coverage, and
documentation precision rather than fixing a currently failing check.

## Gaps / remaining work before review and merge

### 1. Changeset and public API surface accuracy

`.changeset/draft-publish-dx.md` describes the user-visible behavior well, but it does not
explicitly call out the changed public TypeScript surface that deserves reviewer attention:

- `@raurus/core-ui`: new `PublishHandler` type; `onPublish` now accepts a handler returning
  `boolean | void`; `requestPublish(): Promise<boolean>` (was `Promise<void>`); new
  `publishable`/`hasUnpublishedDraft` options and state fields.
- `@raurus/server`: new `PublishPageResult`; `ContentRepository.publishPage` returns
  `PublishPageResult`; Publish response now includes `published: boolean` and
  `publishedAt: string | null` (null for an unpublished empty Page).
- `@raurus/react`: `UseRaurusPageResult.handlePublish(): Promise<boolean>`; new
  `hasUnpublishedDraft` result field; `RaurusPageProvider` wires `publishable` and
  `hasUnpublishedDraft`.

The changeset should state whether these changes are intentionally minor (the current file says
minor for all three packages), and whether the API additions are additive or require migration.
(The changeset currently reads as additive behavior polish; the type signatures above are part of
the contract.)

### 2. React publish-response hardening

In `packages/react/src/hooks/use-raurus-page.ts`, `handlePublish` currently decides:

```ts
const changed = !(isRecord(body) && body["published"] === false);
```

If a successful response body is missing, malformed, or lacks the `published` field, the hook
treats it as a successful publish. If `placeholders` is missing or invalid, it falls back to
copying `draftRef` into `publishedRef`, clearing the unpublished cue and reporting “Published”
without server confirmation. Add response-shape validation (or explicitly document backward
compatibility for older servers) and test the behavior. Decide with the owner whether a missing
`published` field should be treated as legacy `true` or rejected.

### 3. Test coverage gaps

Existing tests cover the main paths, but these cases are not directly exercised:

- React hook (`packages/react/src/hooks/use-raurus-page.test.tsx`): no direct test of
  `handlePublish()` when the server responds `published: false` (both the empty-page
  `revision: 0, publishedAt: null` case and the unchanged-existing-snapshot case), including the
  returned boolean, save status remaining idle/not “Published”, launcher cue/publishable state,
  and no revision change in the mocked response.
- React hook: malformed/invalid publish response handling (see gap 2), including ensuring the
  unpublished cue is not accidentally cleared.
- React dev warnings: tests assert warning presence in development but not silence when
  `isDev()` is false (`NODE_ENV=production` / production Vite mode). Add a focused test for the
  production path, or document that the runtime guard is intentionally covered by build mode.
- Server adapter parity: no-op publish is tested through `server.test.ts`, memory, SQLite SQL,
  and Mongo. D1/Turso/Postgres/local wrappers delegate to `createSqlRepository`, so shared SQL
  coverage is indirect; consider one wrapper-level assertion or explicitly rely on the shared
  implementation and note it in the PR. Also consider a non-text (image/link) equality check and
  order-independent Draft row comparison, since `placeholdersEqual` compares by id/content.
- Core UI: `publishable`/`hasUnpublishedDraft` browser tests exist; confirm the new launcher cue
  is covered visually or in Storybook if visual regressions matter for review.

### 4. Placeholder identity contract: documentation vs implementation

`CONTEXT.md`, `docs/adr/0005-draft-published-page-snapshots.md`, the changeset, and
`packages/react/AGENTS.md` say that changing a Placeholder's `id` **or target tag/type** creates a
different Placeholder whose stored content no longer applies. The implementation keys placeholders
only by page-local `id`:

- `RaurusEditable` uses the explicit id (or generated fallback) as the key; it does not include
  target tag/type in the key, and the duplicate-id warning only checks ids.
- The server stores rows by `(pageId, placeholderId)` and validates only `Data.type` inside the
  saved payload.
- `resolvePlaceholderRender(data, tagName)` ignores incompatible content types (for example, text
  data does not render into an `img`), but the stored override remains under the same id and can
  apply again if the tag/type changes back. Link data still renders its `text` into a non-`img`,
  non-`a` target, so changing `<a>` to `<p>` with the same id does not fully invalidate the row.

Before merge, either narrow this documentation claim to match the implemented behavior (changing
the id creates a different Placeholder; changing target tag/type makes stored content
incompatible or ignored) or add implementation-level type/identity validation. This should be an
owner decision because changing the storage key is a larger, potentially breaking change.

### 5. Docs precision around where `publishable` is derived

`packages/core-ui/AGENTS.md`, ADR-0005, and the changeset describe “Publish is disabled … when
Draft has no stored changes” as if core-ui derived that automatically. In code, core-ui only
reads the `publishable` flag (default `true`); `RaurusPageProvider` derives it from
`useRaurusPage().hasUnpublishedDraft`. Standalone `RaurusProvider` integrations keep
`publishable: true` unless they pass the option. Clarify the package boundary in docs so
integrators know they must supply `publishable`/`hasUnpublishedDraft` when not using
`RaurusPageProvider`.

### 6. Minor duplication and UX decision

- `samePlaceholderData` exists in both `@raurus/core-ui` (`src/placeholders/data.ts`) and
  `@raurus/react` (`use-raurus-page.ts`), and `placeholdersEqual` is duplicated in
  `@raurus/server/src/placeholders.ts`. This is acceptable but risks drift; React could import a
  shared equality helper from core-ui if it is exported. Treat as optional cleanup, not a blocker.
- Publish becomes enabled as soon as the client-side Draft differs from the Published page,
  including before the debounced autosave has reached the server; `handlePublish` flushes the save
  first, so publish-and-save works, but “stored Draft changes” wording should match this behavior
  or the UI should wait for a saved state. Owner should confirm intent.

## Ordered tasks

### Task 1 — Settle the placeholder tag/type contract and align docs/changeset

Files:
- `CONTEXT.md`
- `docs/adr/0005-draft-published-page-snapshots.md`
- `packages/react/AGENTS.md`
- `.changeset/draft-publish-dx.md`
- If enforcement is chosen: `packages/react/src/components/editable.tsx`,
  `packages/react/src/components/provider.tsx`, `packages/server/src/placeholders.ts` /
  `schemas.ts`, and tests.

Work:
- Decide whether tag/type is part of Placeholder identity or only an id-based key with
  type-incompatible rendering.
- If docs-only: rewrite the four files to state that changing `id` creates a different Placeholder,
  while changing the target tag/type makes a stored override incompatible/ignored unless it matches
  the new type; mention the stored row may reappear if the tag/type is changed back.
- If enforcement: define and test the rule for same-id/different-type saves (reject vs replace) and
  update all four docs accordingly.

Acceptance criteria:
- All four docs use identical wording about id and tag/type behavior.
- No statement claims a behavior that the implementation does not enforce.
- If behavior changed, server and React tests cover same-id text→image and link→text changes.

Verification: `pnpm check && pnpm --filter @raurus/server test && pnpm --filter @raurus/react test`.

### Task 2 — Harden and test the React publish response path

Files:
- `packages/react/src/hooks/use-raurus-page.ts`
- `packages/react/src/hooks/use-raurus-page.test.tsx`
- `docs/adr/0005-draft-published-page-snapshots.md` or `packages/react/AGENTS.md` if compatibility
  behavior is documented

Work:
- Validate the Publish response body shape (`published` boolean and valid `placeholders` array)
  before mutating `publishedRef`/`draftRef` and clearing the unpublished cue.
- Decide with the owner how to handle a legacy response without `published` (treat as `true` only
  when placeholders are valid, or return an error).
- Add tests for:
  - `published: false` with `{ revision: 0, publishedAt: null, placeholders: [] }` on an empty
    page: `handlePublish()` returns `false`, status does not become “Published”, cue stays/becomes
    hidden as appropriate, no revision bump expected.
  - `published: false` with an existing equal snapshot: same expectations, published map remains
    current.
  - malformed 200 response: hook does not falsely claim “Published” or clear an unpublished Draft
    indicator; returns/threw as designed.
- Consider extracting shared publish response parsing to reduce branch complexity.

Acceptance criteria:
- The hook never treats an invalid response as a written revision.
- New unit tests fail on the old `changed` logic for the malformed case and pass after the fix.
- Existing publish test at line ~264 (legacy response without `published`) remains intentional and
  covered by the chosen compatibility decision.

Verification: `pnpm --filter @raurus/react test && pnpm --filter @raurus/react typecheck`.

### Task 3 — Add remaining development-warning and adapter tests

Files:
- `packages/react/src/components/raurus.test.tsx` (production-mode warning suppression and/or
  `isDev` behavior)
- `packages/server/src/database/adapters.test.ts` (optional wrapper parity / non-text equality)
- `packages/server/src/server.test.ts` (optional link/image no-op publish or order-independent
  Draft check)

Work:
- Test that missing/duplicate id warnings are emitted in development and suppressed when
  `isDev()` sees production; keep `console.warn` restoration in `finally`.
- Add the smallest meaningful adapter/no-op cases if Task 1 or the equality helper changes; avoid
  duplicating the existing shared SQL tests unnecessarily.

Acceptance criteria:
- Warning tests cover both dev and production branches without leaking global console state.
- Any added server tests assert exact `published`, `revision`, and `publishedAt` outcomes.

Verification: `pnpm --filter @raurus/react test && pnpm --filter @raurus/server test`.

### Task 4 — Update the changeset and package-boundary docs

Files:
- `.changeset/draft-publish-dx.md`
- `packages/core-ui/AGENTS.md`
- `packages/react/AGENTS.md`
- `packages/server/AGENTS.md`
- `docs/adr/0005-draft-published-page-snapshots.md`

Work:
- Expand the changeset to list the changed public types/signatures from gap 1 and confirm the minor
  bump level for `@raurus/core-ui`, `@raurus/react`, and `@raurus/server`.
- State in core-ui docs that `publishable`/`hasUnpublishedDraft` are caller-supplied options and
  that `RaurusPageProvider` derives them; state that standalone providers default `publishable` to
  true.
- Align the Drawer/launcher wording with the final behavior decided in Task 5 (below).
- Keep the release PR #6 hold note out of code/PR release actions; do not run or edit release
  workflow files.

Acceptance criteria:
- `pnpm exec changeset status` succeeds and reports the intended packages.
- Package/app AGENTS docs match code behavior and root AGENTS conventions.
- Changeset prose covers every public API type/behavior change in the diff.

Verification: `pnpm exec changeset status`; review `git diff main...HEAD -- .changeset packages docs`.

### Task 5 — Confirm UX edge cases and optional deduplication

Files:
- `packages/core-ui/src/raurus/slots/drawer.ts`, `launcher.ts`, `raurus.test.ts` if behavior
  changes
- `packages/react/src/hooks/use-raurus-page.ts` and/or `packages/core-ui/src/placeholders/data.ts`
  for optional shared equality helper

Work:
- Confirm with the owner whether Publish should be enabled immediately on a local edit (current
  behavior flushes autosave before POST) or only after the Draft save completes; adjust
  `hasUnpublishedDraft`/`publishable` timing and tests if needed.
- Confirm launcher cue behavior when the page has an unpublished Draft before entering Edit mode
  and after session loss/focus refresh; add a regression test if behavior changes.
- If desired, export/share `samePlaceholderData` from core-ui for React rather than keeping a
  duplicate copy (server remains independent). Do not block merge on this cleanup.

Acceptance criteria:
- Owner decision recorded in the plan/PR notes; any behavior change has updated browser/unit tests.
- No duplicate-id/launcher cue regressions in existing core-ui and React suites.

Verification: `pnpm --filter @raurus/core-ui test && pnpm --filter @raurus/react test`.

### Task 6 — Final review and landing

Files: no new product changes except review fixes found above.

Work:
- Run the full CI-equivalent commands in order:
  1. `pnpm build`
  2. `pnpm check`
  3. `pnpm test`
  4. `pnpm exec changeset status`
- Walk the `git diff main...draft-publish-dx` file list against the acceptance criteria above;
  confirm no unrelated files, no release workflow changes, and no `main` changes.
- After owner approval, push the branch and open a normal feature PR against `main` with the
  release PR #6 hold stated in the PR body/notes. Do not merge, version, or publish; do not touch
  the release PR or `main` as part of this plan.

Acceptance criteria:
- All four commands pass.
- PR diff is scoped to the two existing commits plus the review fixes (and this plan document if
  kept in the branch).
- Release PR #6 remains untouched and release work remains out of scope.

Verification: `pnpm build && pnpm check && pnpm test && pnpm exec changeset status`.

## Open questions for the owner

1. **Tag/type contract**: Should changing a target tag/type be enforced as a different Placeholder
   (larger server/client change), or should the docs and changeset be narrowed to describe the
   current id-keyed behavior with type-gated rendering? See Task 1.
2. **Publish response compatibility**: May the React hook reject a 200 publish response that lacks
   a valid `published` boolean/valid `placeholders`, or must it remain backward-compatible with
   older servers that omit `published`? See Task 2 and the existing legacy-response test.
3. **Publish enable timing**: Is it intended that Publish becomes enabled on an unsaved local edit
   and `handlePublish` flushes the autosave before POST, or should Publish wait until the save
   succeeds? See Task 5.
4. **Public docs**: This repo has no root or package READMEs with public API docs; internal
   AGENTS/ADR updates are the current convention. Is that sufficient for the new `publishable`,
   `hasUnpublishedDraft`, `onPublish` no-op return, `published` response field, and stable-id
   requirement, or should a user-facing docs page be added before merge?
5. **Release coordination**: Release PR #6 is on hold. Should `.changeset/draft-publish-dx.md` be
   kept as-is for the eventual release PR once unheld, and is the minor bump appropriate for the
   public type changes? Any versioning/release action is explicitly out of scope for this plan.
6. **Optional cleanup**: Is deduplicating placeholder equality helpers across core-ui/React
   (`samePlaceholderData`) worth doing now, or defer until after this branch lands?

## Explicitly out of scope

- Release PR #6 (intentionally on hold), Version Packages updates, `changeset publish`, npm
  trusted-publisher setup, changelog generation, tags, and release workflow changes.
- Any edits to `main` or the existing `/Users/rh/orca/workspaces/raurus/draft-publish-dx` worktree.
- Pushing branches or opening PRs from this planning task.

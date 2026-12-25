# Draft-publish follow-ups

Status: open review follow-ups from the landed `draft-publish-dx` work. Completed tasks and landing details from the original plan were removed once implemented; the decisions live in [ADR-0005](../adr/0005-draft-published-page-snapshots.md) and the current package docs.

These items were confirmed during the earlier review and are still present in the current client/React code.

## 1. Equivalent `initialSnapshot` objects reset Draft tracking

`useRaurusPage` resets `publishedRef` and `draftRef` to the snapshot map in an effect keyed on the recomputed `matchingMap` reference (`packages/react/src/hooks/use-raurus-page.ts`). A parent that re-renders with a freshly allocated but content-equivalent `initialSnapshot` object changes that reference and silently replaces known Draft overrides with the Published snapshot, while `loadState` still displays the loaded Draft.

Work: bind the ref reset to snapshot key or load transitions (or compare values) instead of object identity, and add a regression test with two Placeholders where an equivalent snapshot re-render preserves a known Draft override and `hasUnpublishedDraft`.

## 2. `RaurusEditable` id edge cases

`useRaurusEditable` (`packages/react/src/components/editable-shared.ts`) normalizes an empty `placeholderId` away for `elementId` and `placeholderKey`, but still passes `slotProps.placeholderId = ""` to core-ui; core-ui then stores and renders under `""` while React tracks the generated `useId`. Changing `id`/`placeholderId` in place also keeps the `initialData` captured once with `useState`, applying the old key's data to the new key.

Work:

- Normalize empty-string ids once before slot props and React keys (or reject/warn consistently) so React and core-ui never disagree; cover `placeholderId=""`.
- Settle in-place id changes with remount/`key` guidance or a safe reset/re-capture, with a regression test.
- Lock combined `placeholderId` + `id` precedence with a test; docs currently say `placeholderId` or `id` supplies the id and `placeholderId` wins.

## 3. Publish validation ordering and dashboard counts

- `validateDraftForPublish` runs before `repository.publishPage` checks whether Draft equals Published (`packages/server/src/router.ts`). A no-op publish can therefore fail with `400` when the already-Published snapshot references a local asset that is no longer ready/allowed even though no write would occur. Decide whether to check no-op first or document this accepted behavior/test it.
- `listPages` counts Draft placeholder rows (`packages/server/src/database/*`); a Page that exists only as a Published snapshot is listed with count `0`. Confirm whether the Dashboard “Saved placeholders” count should reflect Draft rows or Published content.

## 4. Changeset and optional test hardening

- Confirm whether `.changeset/draft-publish-dx.md` needs to enumerate every changed public type/signature (for example `PublishPageResult`, `PublishHandler`, `ContentRepository.publishPage`'s changed return contract) and whether the minor bump wording is sufficient for custom repository implementers.
- Optional: add a production-mode path test for development-only id/duplicate warnings and assertion coverage for generated-id fallback and duplicate explicit ids.

import { PLACEHOLDER_CHANGE_REASON_ENUM, SAVE_STATUS_ENUM } from "@raurus/core";
import type { Data, SaveStatus } from "@raurus/core";
import {
    placeholderMapsEqual,
    toPlaceholderMap,
} from "@raurus/core/placeholders";

import { PAGE_LOAD_SOURCE_ENUM } from "./constants";
import type { PageLoadSource } from "./constants";
import { PageAuthorizationError } from "./http-page-store";
import type { PageStore } from "./page-store";

export interface PageClientSnapshot {
    pageId: string;
    placeholders: Data[];
    canEdit: boolean;
    /** Owner-only hint computed server-side; custom snapshots may omit it. */
    hasUnpublishedDraft?: boolean;
}

export interface PageClientState {
    loading: boolean;
    error: string | null;
    initialPlaceholders: Map<string, Data> | null;
    canEdit: boolean;
    saveStatus: SaveStatus;
    isDirty: boolean;
    hasUnpublishedDraft: boolean;
}

export interface PageClientOptions {
    store: PageStore;
    pageId: string;
    /** Debounce before autosaving Draft changes. */
    debounceMs: number;
    /** Serializable server snapshot for the initial render. Caller must match `pageId`. */
    initialSnapshot?: PageClientSnapshot | null;
    /** Notifies the caller whether unsaved Draft changes are pending. */
    onDirtyChange?: (dirty: boolean) => void;
}

export interface PageClientPlaceholderDetails {
    reason: string;
}

export interface PageClient {
    getState: () => PageClientState;
    subscribe: (listener: () => void) => () => void;
    start: () => void;
    dispose: () => void;
    flushSave: () => Promise<void>;
    blockNavigation: (blocker?: () => Promise<boolean>) => Promise<boolean>;
    handleEditModeChange: (editMode: boolean) => void;
    handlePlaceholderChange: (
        data: Data,
        details: PageClientPlaceholderDetails
    ) => void;
    handleSelectedChange: (selected: string[]) => void;
    handleSave: () => Promise<void>;
    handlePublish: () => Promise<boolean>;
    resolveImage: (file: File) => Promise<string>;
}

export const createPageClient = (options: PageClientOptions) => {
    const { store, debounceMs } = options;
    const listeners = new Set<() => void>();

    const snapshot = options.initialSnapshot ?? null;

    const snapshotMap =
        snapshot === null ? null : toPlaceholderMap(snapshot.placeholders);

    const snapshotEdit = snapshot !== null && snapshot.canEdit;

    const snapshotProvidesDraftStatus =
        snapshot !== null &&
        snapshotEdit &&
        snapshot.hasUnpublishedDraft !== undefined;

    let state: PageClientState = {
        loading: snapshotMap === null,
        error: null,
        initialPlaceholders: snapshotMap,
        canEdit: snapshotEdit,
        saveStatus: SAVE_STATUS_ENUM.IDLE,
        isDirty: false,
        hasUnpublishedDraft:
            snapshotEdit && snapshot?.hasUnpublishedDraft === true,
    };

    let published =
        snapshotMap === null
            ? new Map<string, Data>()
            : new Map<string, Data>(snapshotMap);

    let draft =
        snapshotMap === null
            ? new Map<string, Data>()
            : new Map<string, Data>(snapshotMap);

    const dirty = new Map<string, Data>();
    let draftLoadEdits: Map<string, Data> | null = null;

    let editMode = false;
    let source: PageLoadSource = PAGE_LOAD_SOURCE_ENUM.PUBLISHED;
    let started = false;
    let authExpired = false;
    let selectedId: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let saveChain: Promise<unknown> = Promise.resolve();
    let loadRequest = 0;
    let draftRequest = 0;
    let draftProbeRequest = 0;
    let sessionRequest: Promise<void> | null = null;
    let removeListeners: (() => void) | null = null;

    const emit = () => {
        for (const listener of listeners) {
            listener();
        }
    };

    const patch = (next: Partial<PageClientState>) => {
        const previousDirty = state.isDirty;
        state = { ...state, ...next };

        if (state.isDirty !== previousDirty) {
            options.onDirtyChange?.(state.isDirty);
        }

        emit();
    };

    const hasDraftChanges = () => !placeholderMapsEqual(draft, published);

    const checkDraftStatus = async () => {
        draftProbeRequest += 1;
        const request = draftProbeRequest;

        const placeholders = await store.loadDraft().catch(() => null);

        if (placeholders === null || request !== draftProbeRequest) {
            return;
        }

        patch({
            hasUnpublishedDraft: !placeholderMapsEqual(
                toPlaceholderMap(placeholders),
                published
            ),
        });
    };

    const loadDraft = async () => {
        draftRequest += 1;
        const request = draftRequest;
        draftProbeRequest += 1;
        const localEdits = new Map<string, Data>();
        draftLoadEdits = localEdits;

        try {
            const placeholders = await store.loadDraft();

            if (draftLoadEdits === localEdits) {
                draftLoadEdits = null;
            }

            if (request !== draftRequest) {
                return;
            }

            const nextDraft = toPlaceholderMap(placeholders);
            const nextView = new Map(nextDraft);

            for (const [id, data] of localEdits) {
                nextView.set(id, data);

                if (!dirty.has(id)) {
                    nextDraft.set(id, data);
                }
            }

            draft = nextDraft;
            source = PAGE_LOAD_SOURCE_ENUM.DRAFT;

            patch({
                initialPlaceholders: nextView,
                hasUnpublishedDraft: hasDraftChanges(),
                saveStatus:
                    localEdits.size === 0 && dirty.size === 0
                        ? SAVE_STATUS_ENUM.IDLE
                        : state.saveStatus,
            });
        } catch (error: unknown) {
            if (draftLoadEdits === localEdits) {
                draftLoadEdits = null;
            }

            if (request !== draftRequest) {
                return;
            }

            const message =
                error instanceof Error && error.message.length > 0
                    ? error.message
                    : "Unable to load draft content.";

            patch({
                error: message,
                saveStatus: SAVE_STATUS_ENUM.ERROR,
            });
        }
    };

    const loadPublished = async () => {
        loadRequest += 1;
        const request = loadRequest;
        draftProbeRequest += 1;

        if (dirty.size === 0) {
            selectedId = null;
        }

        clearTimeout(timer);
        timer = undefined;

        try {
            const loaded = await store.loadPublished();

            if (request !== loadRequest) {
                return;
            }

            published = toPlaceholderMap(loaded.placeholders);
            draft = new Map(published);
            source = PAGE_LOAD_SOURCE_ENUM.PUBLISHED;

            patch({
                loading: false,
                error: null,
                initialPlaceholders: published,
                canEdit: loaded.canEdit,
                saveStatus: SAVE_STATUS_ENUM.IDLE,
                hasUnpublishedDraft: false,
            });

            if (loaded.canEdit && loaded.hasUnpublishedDraft !== undefined) {
                patch({ hasUnpublishedDraft: loaded.hasUnpublishedDraft });
            } else if (loaded.canEdit) {
                void checkDraftStatus();
            }

            if (
                editMode &&
                loaded.canEdit &&
                source === PAGE_LOAD_SOURCE_ENUM.PUBLISHED
            ) {
                void loadDraft();
            }
        } catch (error: unknown) {
            if (request !== loadRequest) {
                return;
            }

            const message =
                error instanceof Error && error.message.length > 0
                    ? error.message
                    : "Unable to load page content.";

            patch({
                loading: false,
                error: message,
                initialPlaceholders: null,
                canEdit: false,
            });
        }
    };

    const restorePublished = () => {
        draftRequest += 1;
        draftProbeRequest += 1;
        dirty.clear();
        source = PAGE_LOAD_SOURCE_ENUM.PUBLISHED;

        patch({
            loading: false,
            error: null,
            initialPlaceholders: new Map(published),
            saveStatus: SAVE_STATUS_ENUM.ERROR,
            isDirty: false,
            hasUnpublishedDraft: hasDraftChanges(),
        });
    };

    const reloadPublished = async () => {
        draftProbeRequest += 1;

        try {
            await flushSave();
        } catch {
            restorePublished();

            return;
        }

        try {
            let placeholders: Data[];

            if (store.loadPublishedPlaceholders === undefined) {
                const { placeholders: loadedPlaceholders } =
                    await store.loadPublished();

                placeholders = loadedPlaceholders;
            } else {
                placeholders = await store.loadPublishedPlaceholders();
            }

            published = toPlaceholderMap(placeholders);
            source = PAGE_LOAD_SOURCE_ENUM.PUBLISHED;

            patch({
                loading: false,
                error: null,
                initialPlaceholders: published,
                saveStatus: SAVE_STATUS_ENUM.IDLE,
                hasUnpublishedDraft: hasDraftChanges(),
            });
        } catch {
            patch({ saveStatus: SAVE_STATUS_ENUM.ERROR });
        }
    };

    const refreshCanEdit = async () => {
        if (sessionRequest !== null) {
            await sessionRequest;

            return;
        }

        const task = (async () => {
            const next = await store.checkSession().catch(() => null);

            if (started && next !== null) {
                patch({ canEdit: next });
            }
        })();

        sessionRequest = task;
        await task;

        if (sessionRequest === task) {
            sessionRequest = null;
        }
    };

    const saveEntries = async (
        entries: readonly (readonly [string, Data])[]
    ): Promise<void> => {
        const [head, ...rest] = entries;

        if (head === undefined) {
            return;
        }

        const [id, data] = head;

        try {
            await store.savePlaceholder(data);
            dirty.delete(id);
            draft.set(id, data);
        } catch (error: unknown) {
            const failure =
                error instanceof Error && error.message.length > 0
                    ? error
                    : new Error("Saving failed. Try again.", { cause: error });

            if (
                error instanceof PageAuthorizationError ||
                (error instanceof Error &&
                    error.name === "PageAuthorizationError")
            ) {
                authExpired = true;
                patch({ canEdit: false });
            }

            patch({ saveStatus: SAVE_STATUS_ENUM.ERROR });
            throw failure;
        }

        await saveEntries(rest);
    };

    const saveDirty = async () => {
        clearTimeout(timer);
        timer = undefined;

        if (dirty.size === 0) {
            return;
        }

        patch({ saveStatus: SAVE_STATUS_ENUM.SAVING });

        const run = async () => {
            await saveEntries([...dirty.entries()]);

            if (authExpired) {
                authExpired = false;
                patch({ canEdit: true });
            }

            patch({
                saveStatus: SAVE_STATUS_ENUM.SAVED,
                isDirty: dirty.size > 0,
                hasUnpublishedDraft: hasDraftChanges(),
            });
        };

        const previous = saveChain.catch(() => false);
        const task = previous.then(run);
        saveChain = task.catch(() => false);

        await task;
    };

    const flushSave = async () => {
        await saveDirty();
    };

    const handleEditModeChange = (nextEditMode: boolean) => {
        editMode = nextEditMode;

        if (!started || state.loading || state.error !== null) {
            return;
        }

        const active = editMode && state.canEdit;

        if (active && source === PAGE_LOAD_SOURCE_ENUM.PUBLISHED) {
            void loadDraft();

            return;
        }

        if (!active && source === PAGE_LOAD_SOURCE_ENUM.DRAFT) {
            void reloadPublished();
        }
    };

    const onFocus = () => {
        void refreshCanEdit();
    };

    const onVisibility = () => {
        if (document.visibilityState === "visible") {
            void refreshCanEdit();
        }
    };

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
        if (dirty.size > 0) {
            event.preventDefault();
        }
    };

    const client: PageClient = {
        getState: () => state,
        subscribe: (listener) => {
            listeners.add(listener);

            return () => {
                listeners.delete(listener);
            };
        },
        start: () => {
            if (started) {
                return;
            }

            started = true;
            options.onDirtyChange?.(state.isDirty);

            if (snapshotMap === null) {
                void loadPublished();
            } else if (snapshotEdit && !snapshotProvidesDraftStatus) {
                void checkDraftStatus();
            }

            if (typeof window === "undefined") {
                return;
            }

            window.addEventListener("focus", onFocus);
            document.addEventListener("visibilitychange", onVisibility);
            window.addEventListener("beforeunload", onBeforeUnload);

            removeListeners = () => {
                window.removeEventListener("focus", onFocus);
                document.removeEventListener("visibilitychange", onVisibility);
                window.removeEventListener("beforeunload", onBeforeUnload);
            };
        },
        dispose: () => {
            started = false;
            clearTimeout(timer);
            timer = undefined;
            loadRequest += 1;
            draftRequest += 1;
            draftProbeRequest += 1;
            removeListeners?.();
            removeListeners = null;

            if (dirty.size > 0) {
                void flushSave().catch(() => false);
            }
        },
        flushSave,
        blockNavigation: async (blocker) => {
            if (dirty.size === 0) {
                return true;
            }

            if (blocker !== undefined) {
                return await blocker();
            }

            await flushSave();

            return true;
        },
        handleEditModeChange,
        handlePlaceholderChange: (data, details) => {
            if (details.reason === PLACEHOLDER_CHANGE_REASON_ENUM.CAPTURE) {
                return;
            }

            draftLoadEdits?.set(data.placeholder_id, data);
            dirty.set(data.placeholder_id, data);

            patch({
                saveStatus: SAVE_STATUS_ENUM.SAVING,
                isDirty: true,
            });

            clearTimeout(timer);
            timer = setTimeout(() => {
                timer = undefined;
                void flushSave().catch(() => false);
            }, debounceMs);
        },
        handleSelectedChange: (selected) => {
            selectedId = selected[0] ?? null;
        },
        handleSave: async () => {
            await flushSave();
        },
        handlePublish: async () => {
            await flushSave();

            try {
                const result = await store.publish();
                published = toPlaceholderMap(result.placeholders);

                if (result.published) {
                    draft = new Map(published);
                    patch({
                        saveStatus: SAVE_STATUS_ENUM.PUBLISHED,
                        isDirty: false,
                        hasUnpublishedDraft: false,
                    });
                } else {
                    patch({
                        saveStatus: SAVE_STATUS_ENUM.IDLE,
                        hasUnpublishedDraft: hasDraftChanges(),
                    });
                }

                return result.published;
            } catch (error: unknown) {
                if (
                    error instanceof PageAuthorizationError ||
                    (error instanceof Error &&
                        error.name === "PageAuthorizationError")
                ) {
                    authExpired = true;
                    patch({ canEdit: false });
                }

                throw error;
            }
        },
        resolveImage: async (file) => {
            try {
                return await store.uploadImage(file, {
                    placeholderId: selectedId,
                });
            } catch (error: unknown) {
                if (
                    error instanceof PageAuthorizationError ||
                    (error instanceof Error &&
                        error.name === "PageAuthorizationError")
                ) {
                    authExpired = true;
                    patch({ canEdit: false });
                }

                throw error;
            }
        },
    };

    return client;
};

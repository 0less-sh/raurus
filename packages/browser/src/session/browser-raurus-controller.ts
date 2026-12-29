import {
    PLACEHOLDER_CHANGE_REASON_ENUM,
    PLACEHOLDER_TYPE_ENUM,
    SAVE_STATUS_ENUM,
} from "@raurus/core";
import type { Data, SaveStatus } from "@raurus/core";
import { createRaurusPagePaths } from "@raurus/core/page-paths";

import {
    createBrowserAssetUrl,
    parseBrowserAssetUrl,
} from "@/assets/browser-asset-url";
import { normalizeBrowserPageId } from "@/page-id";
import {
    parsePlaceholderPayload,
    parseStoredPlaceholder,
    placeholderMapsEqual,
    samePlaceholderData,
    toPlaceholderMap,
} from "@/placeholders/data";
import type { PlaceholderInput } from "@/placeholders/data";
import { BrowserStorageError } from "@/store/errors";
import { createIndexedDbBrowserStore } from "@/store/indexeddb-store";
import type { IndexedDbBrowserStoreOptions } from "@/store/indexeddb-store";
import type { BrowserPageRecord } from "@/store/types";

import {
    DEFAULT_BROWSER_ALLOWED_IMAGE_TYPES,
    DEFAULT_BROWSER_DEBOUNCE_MS,
    DEFAULT_BROWSER_MAX_ASSET_BYTES,
} from "./constants";
import type { BrowserRaurusControllerOptions } from "./types";

const toError = (cause: unknown, fallback: string) =>
    cause instanceof Error && cause.message.length > 0
        ? cause
        : new Error(fallback);

const formatBytes = (bytes: number) => {
    if (bytes >= 1024 * 1024) {
        const megabytes = bytes / (1024 * 1024);

        return `${Number.isInteger(megabytes) ? String(megabytes) : megabytes.toFixed(1)} MB`;
    }

    if (bytes >= 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }

    return `${bytes} B`;
};

const createStore = (options: BrowserRaurusControllerOptions) => {
    if (options.store !== undefined) {
        return options.store;
    }

    const storeOptions: IndexedDbBrowserStoreOptions = {};

    if (options.databaseName !== undefined) {
        storeOptions.databaseName = options.databaseName;
    }

    if (options.indexedDB !== undefined) {
        storeOptions.indexedDB = options.indexedDB;
    }

    return createIndexedDbBrowserStore(storeOptions);
};

const DEFAULT_PAGE_PATHS = createRaurusPagePaths();

export const createBrowserRaurusController = (
    options: BrowserRaurusControllerOptions
) => {
    const pathname =
        typeof window === "undefined" ? "/" : window.location.pathname;

    const resolvedPageId =
        options.pageId ??
        (options.pagePaths ?? DEFAULT_PAGE_PATHS).resolvePageId(
            options.locale === undefined
                ? { pathname }
                : { locale: options.locale, pathname }
        );

    const pageId = normalizeBrowserPageId(resolvedPageId);

    const ownsStore = options.store === undefined;
    const store = createStore(options);
    const debounceMs = options.debounceMs ?? DEFAULT_BROWSER_DEBOUNCE_MS;

    const maxAssetBytes =
        options.maxAssetBytes ?? DEFAULT_BROWSER_MAX_ASSET_BYTES;

    const allowedImageTypes =
        options.allowedImageTypes ?? DEFAULT_BROWSER_ALLOWED_IMAGE_TYPES;

    const allowedImageTypeSet = new Set(allowedImageTypes);
    const { onError, onPlaceholdersChange, onStateChange } = options;

    const reportError = (cause: unknown, fallback: string) => {
        const normalized = toError(cause, fallback);

        if (onError === undefined) {
            console.error("[raurus/browser]", normalized);

            return normalized;
        }

        try {
            onError(normalized);
        } catch (handlerError: unknown) {
            console.error(
                "[raurus/browser] The onError handler failed.",
                handlerError
            );
        }

        return normalized;
    };

    let draft = new Map<string, Data>();
    let published = new Map<string, Data>();
    let changeVersion = 0;
    let savedVersion = 0;
    let saveStatus: SaveStatus = SAVE_STATUS_ENUM.IDLE;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let orphanTimer: ReturnType<typeof setTimeout> | undefined;
    let saveChain: Promise<unknown> = Promise.resolve();
    let initialized = false;
    let disposed = false;
    let listenersAttached = false;

    const objectUrlByAssetId = new Map<string, string>();
    const assetIdByObjectUrl = new Map<string, string>();
    const assetUrlTasks = new Map<string, Promise<string | null>>();
    const uploadedAssetIds = new Set<string>();

    const isDirty = () => changeVersion !== savedVersion;

    const getState = () => {
        const hasUnpublishedDraft =
            !isDirty() && !placeholderMapsEqual(draft, published);

        return {
            saveStatus,
            hasUnpublishedDraft,
            publishable: hasUnpublishedDraft && !isDirty(),
        };
    };

    const emitState = () => {
        onStateChange?.(getState());
    };

    const setSaveStatus = (next: SaveStatus) => {
        saveStatus = next;
        emitState();
    };

    const resolveAssetUrl = async (assetId: string) => {
        const cached = objectUrlByAssetId.get(assetId);

        if (cached !== undefined) {
            return cached;
        }

        const pending = assetUrlTasks.get(assetId);

        if (pending !== undefined) {
            return await pending;
        }

        const task = (async () => {
            const asset = await store.getAsset(assetId);

            if (asset === null) {
                return null;
            }

            const url = URL.createObjectURL(asset.blob);
            objectUrlByAssetId.set(assetId, url);
            assetIdByObjectUrl.set(url, assetId);

            return url;
        })();

        assetUrlTasks.set(assetId, task);
        void task
            .catch(() => false)
            .finally(() => {
                assetUrlTasks.delete(assetId);
            });

        return await task;
    };

    const resolvePlaceholderData = async (data: Data) => {
        if (data.type !== PLACEHOLDER_TYPE_ENUM.IMAGE) {
            return data;
        }

        const assetId = parseBrowserAssetUrl(data.url);

        if (assetId === null) {
            return data;
        }

        try {
            const url = await resolveAssetUrl(assetId);

            if (url === null) {
                reportError(
                    new Error(`Browser asset "${assetId}" is missing.`),
                    "A browser asset could not be loaded."
                );

                return { ...data, url: "" };
            }

            return { ...data, url };
        } catch (error: unknown) {
            reportError(error, `Could not load browser asset "${assetId}".`);

            return { ...data, url: "" };
        }
    };

    const resolvePlaceholders = async (placeholders: readonly Data[]) =>
        await Promise.all(placeholders.map(resolvePlaceholderData));

    const revokeAssetUrl = (assetId: string) => {
        const url = objectUrlByAssetId.get(assetId);

        if (url === undefined) {
            return;
        }

        URL.revokeObjectURL(url);
        objectUrlByAssetId.delete(assetId);
        assetIdByObjectUrl.delete(url);
    };

    const revokeAllObjectUrls = () => {
        for (const url of objectUrlByAssetId.values()) {
            URL.revokeObjectURL(url);
        }

        objectUrlByAssetId.clear();
        assetIdByObjectUrl.clear();
        assetUrlTasks.clear();
    };

    const convertRenderedPlaceholder = (data: Data) => {
        if (
            data.type !== PLACEHOLDER_TYPE_ENUM.IMAGE ||
            !data.url.startsWith("blob:")
        ) {
            return data;
        }

        const assetId = assetIdByObjectUrl.get(data.url);

        if (assetId === undefined) {
            throw new BrowserStorageError(
                "Image URL uses a temporary blob: URL that is not a browser asset. Use the Provider's resolveImage to import browser assets."
            );
        }

        return { ...data, url: createBrowserAssetUrl(assetId) };
    };

    const toStoredPlaceholders = (placeholders: ReadonlyMap<string, Data>) => {
        const stored: Data[] = [];

        for (const data of placeholders.values()) {
            const converted = convertRenderedPlaceholder(data);
            const parsed = parseStoredPlaceholder(converted);

            if ("error" in parsed) {
                throw new BrowserStorageError(parsed.error);
            }

            stored.push(parsed.data);
        }

        return stored;
    };

    const collectReferencedAssetIds = () => {
        const assetIds = new Set<string>();

        for (const placeholders of [draft, published]) {
            for (const data of placeholders.values()) {
                if (data.type !== PLACEHOLDER_TYPE_ENUM.IMAGE) {
                    continue;
                }

                const assetId = data.url.startsWith("blob:")
                    ? assetIdByObjectUrl.get(data.url)
                    : parseBrowserAssetUrl(data.url);

                if (assetId !== undefined && assetId !== null) {
                    assetIds.add(assetId);
                }
            }
        }

        return assetIds;
    };

    const pruneUploadedAssets = async () => {
        const referenced = collectReferencedAssetIds();

        const unreferencedUploads = [...uploadedAssetIds].filter(
            (assetId) => !referenced.has(assetId)
        );

        for (const assetId of unreferencedUploads) {
            uploadedAssetIds.delete(assetId);
        }

        await Promise.all(
            unreferencedUploads.map(async (assetId) => {
                try {
                    await store.deleteAsset(assetId);
                } catch (error: unknown) {
                    uploadedAssetIds.add(assetId);
                    reportError(
                        error,
                        `Could not delete unused browser asset "${assetId}".`
                    );
                }

                revokeAssetUrl(assetId);
            })
        );

        for (const assetId of objectUrlByAssetId.keys()) {
            if (!referenced.has(assetId)) {
                revokeAssetUrl(assetId);
            }
        }
    };

    const scheduleSave = () => {
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
        }

        saveTimer = setTimeout(() => {
            saveTimer = undefined;
            void flushSave().catch(() => false);
        }, debounceMs);
    };

    const flushSave = async (reportFailure = true) => {
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }

        const run = async () => {
            if (!isDirty()) {
                return;
            }

            setSaveStatus(SAVE_STATUS_ENUM.SAVING);

            while (changeVersion !== savedVersion) {
                const version = changeVersion;

                try {
                    const stored = toStoredPlaceholders(draft);
                    // oxlint-disable-next-line eslint/no-await-in-loop -- Drain Draft changes serially until the saved version catches up.
                    await store.saveDraft(pageId, stored);
                } catch (error: unknown) {
                    setSaveStatus(SAVE_STATUS_ENUM.ERROR);

                    if (reportFailure) {
                        throw reportError(
                            error,
                            "Could not save browser content."
                        );
                    }

                    throw toError(error, "Could not save browser content.");
                }

                savedVersion = version;
            }

            if (saveTimer !== undefined) {
                clearTimeout(saveTimer);
                saveTimer = undefined;
            }

            setSaveStatus(SAVE_STATUS_ENUM.SAVED);
            await pruneUploadedAssets();
        };

        const task = saveChain.catch(() => false).then(run);
        saveChain = task.catch(() => false);
        await task;
    };

    const publish = async () => {
        await flushSave();

        if (placeholderMapsEqual(draft, published)) {
            setSaveStatus(SAVE_STATUS_ENUM.IDLE);

            return false;
        }

        const candidate = new Map(draft);

        try {
            const publishedChange = await store.publishPage(pageId);

            if (!publishedChange) {
                published = new Map(candidate);
                setSaveStatus(SAVE_STATUS_ENUM.IDLE);

                return false;
            }
        } catch (error: unknown) {
            const normalized = reportError(
                error,
                "Could not publish browser content."
            );

            setSaveStatus(SAVE_STATUS_ENUM.ERROR);
            throw normalized;
        }

        published = new Map(candidate);
        setSaveStatus(SAVE_STATUS_ENUM.PUBLISHED);
        await pruneUploadedAssets();

        return true;
    };

    const scheduleOrphanPrune = () => {
        if (orphanTimer !== undefined) {
            clearTimeout(orphanTimer);
        }

        orphanTimer = setTimeout(() => {
            orphanTimer = undefined;

            if (disposed) {
                return;
            }

            void pruneUploadedAssets().catch(() => false);
        }, 0);
    };

    const resolveImage = async (file: File) => {
        if (!allowedImageTypeSet.has(file.type)) {
            throw new Error(
                `Unsupported image type "${file.type.length > 0 ? file.type : "unknown"}". Use one of: ${allowedImageTypes.join(", ")}.`
            );
        }

        if (file.size > maxAssetBytes) {
            throw new Error(
                `Image is too large (${formatBytes(file.size)}). Browser assets must be ${formatBytes(maxAssetBytes)} or smaller.`
            );
        }

        try {
            const asset = await store.createAsset(file, {
                filename: file.name,
            });

            uploadedAssetIds.add(asset.id);
            const url = URL.createObjectURL(asset.blob);
            objectUrlByAssetId.set(asset.id, url);
            assetIdByObjectUrl.set(url, asset.id);
            scheduleOrphanPrune();

            return url;
        } catch (error: unknown) {
            throw toError(
                error,
                "Could not store the image in browser storage."
            );
        }
    };

    const handlePlaceholderChange = (
        value: PlaceholderInput,
        reason?: string
    ) => {
        if (reason === PLACEHOLDER_CHANGE_REASON_ENUM.CAPTURE) {
            return;
        }

        const parsed = parsePlaceholderPayload(value);

        if (
            parsed === null ||
            samePlaceholderData(draft.get(parsed.placeholder_id), parsed)
        ) {
            return;
        }

        draft.set(parsed.placeholder_id, parsed);
        changeVersion += 1;
        setSaveStatus(SAVE_STATUS_ENUM.SAVING);
        scheduleSave();
    };

    const handleEditModeChange = (editMode: boolean) => {
        if (editMode) {
            onPlaceholdersChange?.(new Map(draft));
        } else {
            if (isDirty()) {
                void flushSave().catch(() => false);
            }

            onPlaceholdersChange?.(new Map(published));
        }

        setSaveStatus(SAVE_STATUS_ENUM.IDLE);
    };

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
        if (isDirty()) {
            event.preventDefault();
        }
    };

    const onPageHide = () => {
        if (isDirty()) {
            void flushSave().catch(() => false);
        }
    };

    const onVisibilityChange = () => {
        if (document.visibilityState === "hidden" && isDirty()) {
            void flushSave().catch(() => false);
        }
    };

    const attachBrowserListeners = () => {
        if (
            typeof window === "undefined" ||
            typeof document === "undefined" ||
            listenersAttached
        ) {
            return;
        }

        listenersAttached = true;
        window.addEventListener("beforeunload", onBeforeUnload);
        window.addEventListener("pagehide", onPageHide);
        document.addEventListener("visibilitychange", onVisibilityChange);
    };

    const detachBrowserListeners = () => {
        if (!listenersAttached) {
            return;
        }

        listenersAttached = false;
        window.removeEventListener("beforeunload", onBeforeUnload);
        window.removeEventListener("pagehide", onPageHide);
        document.removeEventListener("visibilitychange", onVisibilityChange);
    };

    const clear = async () => {
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }

        if (orphanTimer !== undefined) {
            clearTimeout(orphanTimer);
            orphanTimer = undefined;
        }

        const clearTask = saveChain
            .catch(() => false)
            .then(async () => {
                try {
                    await store.clearPage(pageId);
                    const assetIds = [...uploadedAssetIds];
                    uploadedAssetIds.clear();
                    await Promise.all(
                        assetIds.map(async (assetId) => {
                            try {
                                await store.deleteAsset(assetId);
                            } catch (error: unknown) {
                                reportError(
                                    error,
                                    `Could not delete browser asset "${assetId}".`
                                );
                            }
                        })
                    );
                } catch (error: unknown) {
                    const normalized = reportError(
                        error,
                        "Could not clear browser content."
                    );

                    setSaveStatus(SAVE_STATUS_ENUM.ERROR);
                    throw normalized;
                }

                return true;
            });

        saveChain = clearTask.catch(() => false);
        await clearTask;

        draft = new Map<string, Data>();
        published = new Map<string, Data>();
        changeVersion = 0;
        savedVersion = 0;
        revokeAllObjectUrls();
        onPlaceholdersChange?.(new Map());
        setSaveStatus(SAVE_STATUS_ENUM.IDLE);
    };

    const initialize = async () => {
        if (initialized) {
            return;
        }

        initialized = true;
        attachBrowserListeners();

        let initial: BrowserPageRecord;

        try {
            initial = await store.loadPage(pageId);
        } catch (error: unknown) {
            reportError(error, "Could not load browser content.");
            initial = { pageId, draft: [], published: [] };
        }

        const renderedPublished = await resolvePlaceholders(initial.published);
        const renderedDraft = await resolvePlaceholders(initial.draft);
        published = toPlaceholderMap(renderedPublished);
        draft = toPlaceholderMap(renderedDraft);
        changeVersion = 0;
        savedVersion = 0;
        saveStatus = SAVE_STATUS_ENUM.IDLE;
        onPlaceholdersChange?.(new Map(published));
        emitState();
    };

    const dispose = async () => {
        if (disposed) {
            return;
        }

        disposed = true;

        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }

        if (orphanTimer !== undefined) {
            clearTimeout(orphanTimer);
            orphanTimer = undefined;
        }

        detachBrowserListeners();

        try {
            await flushSave(false);
        } catch (error: unknown) {
            reportError(
                error,
                "Could not save browser content before disposing."
            );
        }

        await saveChain.catch(() => false);
        await pruneUploadedAssets();
        revokeAllObjectUrls();

        if (ownsStore) {
            store.close();
        }
    };

    const flush = async () => {
        await flushSave();
    };

    return {
        pageId,
        store,
        initialize,
        getState,
        isDirty,
        handlePlaceholderChange,
        handleEditModeChange,
        flush,
        publish,
        resolveImage,
        clear,
        dispose,
    };
};

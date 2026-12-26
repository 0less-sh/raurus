import type { Data, PublishHandler, SaveHandler } from "@raurus/core-ui";

import {
    createLocalAssetUrl,
    parseLocalAssetUrl,
} from "@/assets/local-asset-url";
import { normalizeLocalPageId } from "@/page-id";
import {
    parsePlaceholderShape,
    parseStoredPlaceholder,
    placeholderMapsEqual,
    samePlaceholderData,
    toPlaceholderMap,
} from "@/placeholders/data";
import { LocalStorageError } from "@/store/errors";
import { createIndexedDbLocalStore } from "@/store/indexeddb-store";
import type { IndexedDbLocalStoreOptions } from "@/store/indexeddb-store";
import type { LocalPageSnapshot, LocalPageStore } from "@/store/types";

import {
    DEFAULT_LOCAL_ALLOWED_IMAGE_TYPES,
    DEFAULT_LOCAL_DEBOUNCE_MS,
    DEFAULT_LOCAL_DRAWER_HINT,
    DEFAULT_LOCAL_MAX_ASSET_BYTES,
} from "./constants";
import type {
    ConnectLocalRaurusOptions,
    LocalRaurusProviderElement,
    LocalRaurusSession,
} from "./types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const toError = (error: unknown, fallback: string): Error =>
    error instanceof Error && error.message.length > 0
        ? error
        : new Error(fallback);

const formatBytes = (bytes: number): string => {
    if (bytes >= 1024 * 1024) {
        const megabytes = bytes / (1024 * 1024);
        return `${Number.isInteger(megabytes) ? String(megabytes) : megabytes.toFixed(1)} MB`;
    }
    if (bytes >= 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }
    return `${bytes} B`;
};

const resolveProvider = (
    provider: ConnectLocalRaurusOptions["provider"]
): LocalRaurusProviderElement => {
    if (typeof provider !== "string") {
        return provider;
    }
    const element =
        document.querySelector<LocalRaurusProviderElement>(provider);
    if (element === null) {
        throw new Error(`No Raurus Provider matched selector "${provider}".`);
    }
    return element;
};

const createStore = (options: ConnectLocalRaurusOptions): LocalPageStore => {
    if (options.store !== undefined) {
        return options.store;
    }

    const storeOptions: IndexedDbLocalStoreOptions = {};
    if (options.databaseName !== undefined) {
        storeOptions.databaseName = options.databaseName;
    }
    if (options.indexedDB !== undefined) {
        storeOptions.indexedDB = options.indexedDB;
    }
    return createIndexedDbLocalStore(storeOptions);
};

/**
 * Connects a `<raurus-provider>` to browser-local Draft and Published content
 * persisted in IndexedDB, including image blobs resolved to object URLs.
 */
export const connectLocalRaurus = async (
    options: ConnectLocalRaurusOptions
): Promise<LocalRaurusSession> => {
    if (
        typeof window === "undefined" ||
        typeof document === "undefined" ||
        typeof customElements === "undefined"
    ) {
        throw new TypeError("connectLocalRaurus can only run in a browser.");
    }
    if (customElements.get("raurus-provider") === undefined) {
        throw new Error(
            'Raurus Provider elements are not defined. Import "@raurus/core-ui" before calling connectLocalRaurus.'
        );
    }

    const provider = resolveProvider(options.provider);
    await Promise.resolve();
    const { api } = provider;
    if (api === undefined) {
        throw new Error(
            "The Raurus Provider did not initialize. Make sure it is connected to the document and @raurus/core-ui is imported."
        );
    }

    const pageId = normalizeLocalPageId(
        options.pageId ?? window.location.pathname
    );
    const ownsStore = options.store === undefined;
    const store = createStore(options);
    const debounceMs = options.debounceMs ?? DEFAULT_LOCAL_DEBOUNCE_MS;
    const canEdit = options.canEdit ?? true;
    const maxAssetBytes =
        options.maxAssetBytes ?? DEFAULT_LOCAL_MAX_ASSET_BYTES;
    const allowedImageTypes =
        options.allowedImageTypes ?? DEFAULT_LOCAL_ALLOWED_IMAGE_TYPES;
    const allowedImageTypeSet = new Set(allowedImageTypes);
    const hasAdminSurface = options.hasAdminSurface ?? false;
    const drawerHint = options.drawerHint ?? DEFAULT_LOCAL_DRAWER_HINT;
    const { onError } = options;

    const reportError = (error: unknown, fallback: string): Error => {
        const normalized = toError(error, fallback);
        if (onError === undefined) {
            console.error("[raurus/local]", normalized);
            return normalized;
        }
        try {
            onError(normalized);
        } catch (handlerError: unknown) {
            console.error(
                "[raurus/local] The onError handler failed.",
                handlerError
            );
        }
        return normalized;
    };

    let draft = new Map<string, Data>();
    let published = new Map<string, Data>();
    let changeVersion = 0;
    let savedVersion = 0;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let orphanTimer: ReturnType<typeof setTimeout> | undefined;
    let saveChain: Promise<unknown> = Promise.resolve();
    let connected = true;

    const objectUrlByAssetId = new Map<string, string>();
    const assetIdByObjectUrl = new Map<string, string>();
    const assetUrlTasks = new Map<string, Promise<string | null>>();
    const uploadedAssetIds = new Set<string>();

    const isDirty = (): boolean => changeVersion !== savedVersion;

    const resolveAssetUrl = async (assetId: string): Promise<string | null> => {
        const cached = objectUrlByAssetId.get(assetId);
        if (cached !== undefined) {
            return cached;
        }
        const pending = assetUrlTasks.get(assetId);
        if (pending !== undefined) {
            return await pending;
        }

        const task = (async (): Promise<string | null> => {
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

    const resolvePlaceholderData = async (data: Data): Promise<Data> => {
        if (data.type !== "image") {
            return data;
        }
        const assetId = parseLocalAssetUrl(data.url);
        if (assetId === null) {
            return data;
        }

        try {
            const url = await resolveAssetUrl(assetId);
            if (url === null) {
                reportError(
                    new Error(`Local image asset "${assetId}" is missing.`),
                    "A local image could not be loaded."
                );
                return { ...data, url: "" };
            }
            return { ...data, url };
        } catch (error: unknown) {
            reportError(
                error,
                `Could not load local image asset "${assetId}".`
            );
            return { ...data, url: "" };
        }
    };

    const resolvePlaceholders = async (
        placeholders: readonly Data[]
    ): Promise<Data[]> =>
        await Promise.all(placeholders.map(resolvePlaceholderData));

    const revokeAssetUrl = (assetId: string): void => {
        const url = objectUrlByAssetId.get(assetId);
        if (url === undefined) {
            return;
        }
        URL.revokeObjectURL(url);
        objectUrlByAssetId.delete(assetId);
        assetIdByObjectUrl.delete(url);
    };

    const revokeAllObjectUrls = (): void => {
        for (const url of objectUrlByAssetId.values()) {
            URL.revokeObjectURL(url);
        }
        objectUrlByAssetId.clear();
        assetIdByObjectUrl.clear();
        assetUrlTasks.clear();
    };

    const convertRenderedPlaceholder = (data: Data): Data => {
        if (data.type !== "image" || !data.url.startsWith("blob:")) {
            return data;
        }

        const assetId = assetIdByObjectUrl.get(data.url);
        if (assetId === undefined) {
            throw new LocalStorageError(
                "Image URL uses a temporary blob: URL that is not a local asset. Use the Provider's resolveImage to import local images."
            );
        }
        return { ...data, url: createLocalAssetUrl(assetId) };
    };

    const toStoredPlaceholders = (
        placeholders: ReadonlyMap<string, Data>
    ): Data[] => {
        const stored: Data[] = [];
        for (const data of placeholders.values()) {
            const converted = convertRenderedPlaceholder(data);
            const parsed = parseStoredPlaceholder(converted);
            if ("error" in parsed) {
                throw new LocalStorageError(parsed.error);
            }
            stored.push(parsed.data);
        }
        return stored;
    };

    const collectReferencedAssetIds = (): Set<string> => {
        const assetIds = new Set<string>();
        for (const placeholders of [draft, published]) {
            for (const data of placeholders.values()) {
                if (data.type !== "image") {
                    continue;
                }
                const assetId = data.url.startsWith("blob:")
                    ? assetIdByObjectUrl.get(data.url)
                    : parseLocalAssetUrl(data.url);
                if (assetId !== undefined && assetId !== null) {
                    assetIds.add(assetId);
                }
            }
        }
        return assetIds;
    };

    const pruneUploadedAssets = async (): Promise<void> => {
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
                        `Could not delete unused local image asset "${assetId}".`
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

    const syncFlags = (): void => {
        const hasUnpublishedDraft =
            !isDirty() && !placeholderMapsEqual(draft, published);
        provider.hasUnpublishedDraft = hasUnpublishedDraft;
        if (hasUnpublishedDraft) {
            provider.removeAttribute("publishable");
        } else {
            provider.setAttribute("publishable", "false");
        }
    };

    const scheduleSave = (): void => {
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
        }
        saveTimer = setTimeout(() => {
            saveTimer = undefined;
            void flushSave().catch(() => false);
        }, debounceMs);
    };

    const flushSave = async (): Promise<void> => {
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }

        const run = async (): Promise<void> => {
            if (!isDirty()) {
                return;
            }

            provider.saveStatus = "saving";
            syncFlags();

            while (changeVersion !== savedVersion) {
                const version = changeVersion;
                try {
                    const stored = toStoredPlaceholders(draft);
                    // oxlint-disable-next-line eslint/no-await-in-loop -- Drain Draft changes serially until the saved version catches up.
                    await store.saveDraft(pageId, stored);
                } catch (error: unknown) {
                    const normalized = reportError(
                        error,
                        "Could not save local content."
                    );
                    provider.saveStatus = "error";
                    syncFlags();
                    throw normalized;
                }
                savedVersion = version;
            }

            if (saveTimer !== undefined) {
                clearTimeout(saveTimer);
                saveTimer = undefined;
            }
            provider.saveStatus = "saved";
            syncFlags();
            await pruneUploadedAssets();
        };

        const task = saveChain.catch(() => false).then(run);
        saveChain = task.catch(() => false);
        await task;
    };

    const handleSave: SaveHandler = async () => {
        await flushSave();
    };

    const handlePublish: PublishHandler = async (): Promise<boolean> => {
        await flushSave();
        if (placeholderMapsEqual(draft, published)) {
            provider.saveStatus = "idle";
            syncFlags();
            return false;
        }

        const candidate = new Map(draft);
        try {
            const publishedChange = await store.publishPage(pageId);
            if (!publishedChange) {
                published = new Map(candidate);
                provider.saveStatus = "idle";
                syncFlags();
                return false;
            }
        } catch (error: unknown) {
            const normalized = reportError(
                error,
                "Could not publish local content."
            );
            provider.saveStatus = "error";
            syncFlags();
            throw normalized;
        }

        published = new Map(candidate);
        provider.saveStatus = "published";
        syncFlags();
        await pruneUploadedAssets();
        return true;
    };

    const scheduleOrphanPrune = (): void => {
        if (orphanTimer !== undefined) {
            clearTimeout(orphanTimer);
        }
        orphanTimer = setTimeout(() => {
            orphanTimer = undefined;
            if (!connected) {
                return;
            }
            void pruneUploadedAssets().catch(() => false);
        }, 0);
    };

    const resolveImage = async (file: File): Promise<string> => {
        if (!allowedImageTypeSet.has(file.type)) {
            throw new Error(
                `Unsupported image type "${file.type.length > 0 ? file.type : "unknown"}". Use one of: ${allowedImageTypes.join(", ")}.`
            );
        }
        if (file.size > maxAssetBytes) {
            throw new Error(
                `Image is too large (${formatBytes(file.size)}). Local images must be ${formatBytes(maxAssetBytes)} or smaller.`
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
            throw toError(error, "Could not store the image locally.");
        }
    };

    const handlePlaceholderChange = (event: Event): void => {
        if (!(event instanceof CustomEvent)) {
            return;
        }
        const detail: unknown = event.detail;
        if (!isRecord(detail) || detail["reason"] === "capture") {
            return;
        }
        const parsed = parsePlaceholderShape(detail["value"]);
        if (
            parsed === null ||
            samePlaceholderData(draft.get(parsed.placeholder_id), parsed)
        ) {
            return;
        }

        draft.set(parsed.placeholder_id, parsed);
        changeVersion += 1;
        provider.saveStatus = "saving";
        syncFlags();
        scheduleSave();
    };

    const handleEditModeChange = (event: Event): void => {
        if (!(event instanceof CustomEvent)) {
            return;
        }
        const detail: unknown = event.detail;
        if (!isRecord(detail)) {
            return;
        }
        const editMode = detail["value"];
        if (typeof editMode !== "boolean") {
            return;
        }

        if (editMode) {
            api.replacePlaceholders(new Map(draft));
        } else {
            if (isDirty()) {
                void flushSave().catch(() => false);
            }
            api.replacePlaceholders(new Map(published));
        }
        provider.saveStatus = "idle";
        syncFlags();
    };

    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
        if (isDirty()) {
            event.preventDefault();
        }
    };

    const onPageHide = (): void => {
        if (isDirty()) {
            void flushSave().catch(() => false);
        }
    };

    const onVisibilityChange = (): void => {
        if (document.visibilityState === "hidden" && isDirty()) {
            void flushSave().catch(() => false);
        }
    };

    const clear = async (): Promise<void> => {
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
            .then(async (): Promise<boolean> => {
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
                                    `Could not delete local image asset "${assetId}".`
                                );
                            }
                        })
                    );
                } catch (error: unknown) {
                    const normalized = reportError(
                        error,
                        "Could not clear local content."
                    );
                    provider.saveStatus = "error";
                    syncFlags();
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
        api.replacePlaceholders(new Map());
        provider.saveStatus = "idle";
        syncFlags();
    };

    const disconnect = async (): Promise<void> => {
        if (!connected) {
            return;
        }
        connected = false;
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }
        if (orphanTimer !== undefined) {
            clearTimeout(orphanTimer);
            orphanTimer = undefined;
        }
        provider.removeEventListener(
            "placeholderchange",
            handlePlaceholderChange
        );
        provider.removeEventListener("editmodechange", handleEditModeChange);
        window.removeEventListener("beforeunload", onBeforeUnload);
        window.removeEventListener("pagehide", onPageHide);
        document.removeEventListener("visibilitychange", onVisibilityChange);

        try {
            await flushSave();
        } catch {
            // flushSave already reported the error.
        }
        await saveChain.catch(() => false);
        await pruneUploadedAssets();

        api.replacePlaceholders(new Map());
        provider.canEdit = false;
        provider.onSave = undefined;
        provider.onPublish = undefined;
        provider.resolveImage = undefined;
        provider.hasUnpublishedDraft = false;
        provider.saveStatus = "idle";
        provider.setAttribute("publishable", "false");
        revokeAllObjectUrls();
        if (ownsStore) {
            store.close();
        }
    };

    provider.canEdit = canEdit;
    if (hasAdminSurface) {
        provider.removeAttribute("has-admin-surface");
    } else {
        provider.setAttribute("has-admin-surface", "false");
    }
    provider.drawerHint = drawerHint;
    provider.onSave = handleSave;
    provider.onPublish = handlePublish;
    provider.resolveImage = resolveImage;
    provider.saveStatus = "idle";

    let initial: LocalPageSnapshot;
    try {
        initial = await store.loadPage(pageId);
    } catch (error: unknown) {
        reportError(error, "Could not load local content.");
        initial = { pageId, draft: [], published: [] };
    }

    const renderedPublished = await resolvePlaceholders(initial.published);
    const renderedDraft = await resolvePlaceholders(initial.draft);
    published = toPlaceholderMap(renderedPublished);
    draft = toPlaceholderMap(renderedDraft);

    api.replacePlaceholders(new Map(published));
    syncFlags();

    provider.addEventListener("placeholderchange", handlePlaceholderChange);
    provider.addEventListener("editmodechange", handleEditModeChange);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return {
        pageId,
        store,
        flush: flushSave,
        clear,
        disconnect,
    };
};

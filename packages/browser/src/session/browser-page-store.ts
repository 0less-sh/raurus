import type { PageStore, PageStoreImageContext } from "@raurus/client";
import { PLACEHOLDER_TYPE_ENUM, placeholderListsEqual } from "@raurus/core";
import type { Data } from "@raurus/core";

import {
    createBrowserAssetUrl,
    parseBrowserAssetUrl,
} from "@/assets/browser-asset-url";
import { parseStoredPlaceholder, toPlaceholderMap } from "@/placeholders/data";
import { BrowserStorageError } from "@/store/errors";
import type { BrowserPageStore } from "@/store/types";

import {
    DEFAULT_BROWSER_ALLOWED_IMAGE_TYPES,
    DEFAULT_BROWSER_MAX_ASSET_BYTES,
} from "./constants";

export interface BrowserPageStoreAdapterOptions {
    store: BrowserPageStore;
    pageId: string;
    /** Whether Browser editing should grant Edit capability. Defaults to true. */
    canEdit?: boolean;
    /** Maximum imported image size in bytes. Defaults to 10 MiB. */
    maxAssetBytes?: number;
    /** Accepted image MIME types. Defaults to png, jpeg, webp, gif, and avif. */
    allowedImageTypes?: readonly string[];
    /** Receives Browser asset load and cleanup errors. */
    onError?: (error: Error) => void;
}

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

/**
 * Adapts a lower-level {@link BrowserPageStore} to the shared page-bound
 * {@link PageStore} seam, translating stable `browser-asset:` references to
 * cached runtime object URLs and back at the save boundary.
 */
export const createBrowserPageStore = (
    options: BrowserPageStoreAdapterOptions
) => {
    const { store, pageId } = options;
    const canEdit = options.canEdit ?? true;

    const maxAssetBytes =
        options.maxAssetBytes ?? DEFAULT_BROWSER_MAX_ASSET_BYTES;

    const allowedImageTypes =
        options.allowedImageTypes ?? DEFAULT_BROWSER_ALLOWED_IMAGE_TYPES;

    const allowedImageTypeSet = new Set(allowedImageTypes);
    const { onError } = options;

    let storedDraft = new Map<string, Data>();
    let storedPublished = new Map<string, Data>();
    let loaded = false;

    const objectUrlByAssetId = new Map<string, string>();
    const assetIdByObjectUrl = new Map<string, string>();
    const uploadedAssetIds = new Set<string>();

    const reportError = (cause: unknown, fallback: string) => {
        const normalized =
            cause instanceof Error && cause.message.length > 0
                ? cause
                : new Error(fallback);

        if (onError === undefined) {
            console.error("[raurus/browser]", normalized);
        } else {
            onError(normalized);
        }

        return normalized;
    };

    const resolveAssetUrl = async (assetId: string) => {
        const cached = objectUrlByAssetId.get(assetId);

        if (cached !== undefined) {
            return cached;
        }

        const asset = await store.getAsset(assetId);

        if (asset === null) {
            return null;
        }

        const url = URL.createObjectURL(asset.blob);
        objectUrlByAssetId.set(assetId, url);
        assetIdByObjectUrl.set(url, assetId);

        return url;
    };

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
    };

    const resolvePlaceholder = async (data: Data) => {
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
        await Promise.all(placeholders.map(resolvePlaceholder));

    const toStoredPlaceholder = (data: Data) => {
        if (data.type !== PLACEHOLDER_TYPE_ENUM.IMAGE) {
            return data;
        }

        if (!data.url.startsWith("blob:")) {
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

    const validateStored = (data: Data) => {
        const parsed = parseStoredPlaceholder(toStoredPlaceholder(data));

        if ("error" in parsed) {
            throw new BrowserStorageError(parsed.error);
        }

        return parsed.data;
    };

    const deleteUploadedAsset = async (assetId: string) => {
        uploadedAssetIds.delete(assetId);
        revokeAssetUrl(assetId);

        try {
            await store.deleteAsset(assetId);
        } catch (error: unknown) {
            uploadedAssetIds.add(assetId);
            reportError(error, `Could not delete browser asset "${assetId}".`);
        }
    };

    const pruneUploadedAssets = async () => {
        const referenced = new Set<string>();

        for (const placeholders of [storedDraft, storedPublished]) {
            for (const data of placeholders.values()) {
                if (data.type !== PLACEHOLDER_TYPE_ENUM.IMAGE) {
                    continue;
                }

                const assetId = parseBrowserAssetUrl(data.url);

                if (assetId !== null) {
                    referenced.add(assetId);
                }
            }
        }

        const unreferenced = [...uploadedAssetIds].filter(
            (assetId) => !referenced.has(assetId)
        );

        await Promise.all(unreferenced.map(deleteUploadedAsset));
    };

    const ensureLoaded = async () => {
        if (loaded) {
            return;
        }

        const record = await store.loadPage(pageId);
        storedDraft = toPlaceholderMap(record.draft);
        storedPublished = toPlaceholderMap(record.published);
        loaded = true;
    };

    const resolvedList = async (placeholders: ReadonlyMap<string, Data>) =>
        await resolvePlaceholders([...placeholders.values()]);

    const adapter: PageStore = {
        loadPublished: async () => {
            try {
                await ensureLoaded();
            } catch (error: unknown) {
                throw reportError(error, "Could not load browser content.");
            }

            const placeholders = await resolvedList(storedPublished);

            return {
                placeholders,
                canEdit,
                hasUnpublishedDraft: !placeholderListsEqual(
                    [...storedDraft.values()],
                    [...storedPublished.values()]
                ),
            };
        },
        loadPublishedPlaceholders: async () => {
            try {
                await ensureLoaded();
            } catch (error: unknown) {
                throw reportError(error, "Could not load browser content.");
            }

            return await resolvedList(storedPublished);
        },
        loadDraft: async () => {
            try {
                await ensureLoaded();
            } catch (error: unknown) {
                throw reportError(error, "Could not load browser content.");
            }

            return await resolvedList(storedDraft);
        },
        savePlaceholder: async (data) => {
            await ensureLoaded();
            const stored = validateStored(data);
            const previous = storedDraft.get(stored.placeholder_id);

            storedDraft.set(stored.placeholder_id, stored);

            try {
                await store.saveDraft(pageId, [...storedDraft.values()]);
            } catch (error: unknown) {
                if (previous === undefined) {
                    storedDraft.delete(stored.placeholder_id);
                } else {
                    storedDraft.set(stored.placeholder_id, previous);
                }

                throw reportError(error, "Could not save browser content.");
            }

            await pruneUploadedAssets();
        },
        publish: async () => {
            await ensureLoaded();

            if (
                placeholderListsEqual(
                    [...storedDraft.values()],
                    [...storedPublished.values()]
                )
            ) {
                return {
                    published: false,
                    placeholders: await resolvedList(storedPublished),
                };
            }

            let changed: boolean;

            try {
                changed = await store.publishPage(pageId);
            } catch (error: unknown) {
                throw reportError(error, "Could not publish browser content.");
            }

            if (changed) {
                storedPublished = new Map(storedDraft);
            }

            await pruneUploadedAssets();

            return {
                published: changed,
                placeholders: await resolvedList(storedPublished),
            };
        },
        uploadImage: async (file: File, _context: PageStoreImageContext) => {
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

                return url;
            } catch (error: unknown) {
                throw error instanceof Error && error.message.length > 0
                    ? error
                    : new Error(
                          "Could not store the image in browser storage."
                      );
            }
        },
        checkSession: async () => await Promise.resolve(canEdit),
        clear: async () => {
            try {
                await store.clearPage(pageId);
            } catch (error: unknown) {
                throw reportError(error, "Could not clear browser content.");
            }

            const assetIds = [...uploadedAssetIds];
            uploadedAssetIds.clear();

            await Promise.all(
                assetIds.map(async (assetId) => {
                    revokeAssetUrl(assetId);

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

            storedDraft = new Map();
            storedPublished = new Map();
            revokeAllObjectUrls();
            loaded = true;
        },
    };

    return adapter;
};

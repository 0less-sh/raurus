import { PLACEHOLDER_TYPE_ENUM } from "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";

import { parseBrowserAssetUrl } from "@/assets/browser-asset-url";
import { normalizeBrowserPageId } from "@/page-id";
import {
    clonePlaceholderData,
    parseStoredPlaceholder,
    placeholderListsEqual,
} from "@/placeholders/data";
import type { PlaceholderInput } from "@/placeholders/data";

import {
    ASSETS_STORE_NAME,
    DEFAULT_BROWSER_DATABASE_NAME,
    BROWSER_DATABASE_VERSION,
    BROWSER_PAGE_RECORD_VERSION,
    PAGES_STORE_NAME,
} from "./constants";
import { BrowserStorageError } from "./errors";
import type {
    BrowserAsset,
    BrowserAssetDetails,
    BrowserPageRecord,
} from "./types";

export interface IndexedDbBrowserStoreOptions {
    databaseName?: string;
    indexedDB?: IDBFactory;
}

interface TransactionStores {
    pages: IDBObjectStore;
    assets: IDBObjectStore;
}

interface StoredPageRecord {
    version?: PlaceholderInput;
    pageId?: PlaceholderInput;
    draft?: PlaceholderInput;
    published?: PlaceholderInput;
}

interface StoredAssetRecord {
    id?: PlaceholderInput;
    filename?: PlaceholderInput;
    contentType?: PlaceholderInput;
    size?: PlaceholderInput;
    createdAt?: PlaceholderInput;
    blob?: PlaceholderInput;
}

interface StoredPlaceholderReference {
    type?: PlaceholderInput;
    url?: PlaceholderInput;
}

const isString = (value: PlaceholderInput): value is string =>
    typeof value === "string";

const isNumber = (value: PlaceholderInput): value is number =>
    typeof value === "number";

const isRecordValue = (value: unknown): value is StoredPageRecord =>
    typeof value === "object" && value !== null;

const isStoredPageValue = (
    value: unknown
): value is StoredPageRecord | undefined =>
    value === undefined || (typeof value === "object" && value !== null);

const isStoredAssetRecord = (value: unknown): value is StoredAssetRecord =>
    typeof value === "object" && value !== null;

const isPlaceholderPayloadList = (
    value: PlaceholderInput
): value is readonly PlaceholderInput[] => Array.isArray(value);

const isStoredPlaceholderReference = (
    value: PlaceholderInput
): value is StoredPlaceholderReference =>
    typeof value === "object" && value !== null;

const storedPageError = (pageId: string) =>
    new BrowserStorageError(
        `Stored browser content for page "${pageId}" is not valid.`
    );

const toStorageError = (cause: unknown, operation: string) => {
    if (cause instanceof BrowserStorageError) {
        return cause;
    }

    if (cause instanceof DOMException) {
        if (cause.name === "QuotaExceededError") {
            return new BrowserStorageError(
                "Browser storage is full. Clear browser content or free up browser space, then try again.",
                { cause }
            );
        }

        if (cause.name === "SecurityError") {
            return new BrowserStorageError(
                "Browser storage is unavailable in this context. Check browser privacy settings and try again.",
                { cause }
            );
        }
    }

    const detail =
        cause instanceof Error && cause.message.length > 0
            ? ` ${cause.message}`
            : "";

    return new BrowserStorageError(
        `Could not ${operation} in browser storage.${detail}`,
        { cause }
    );
};

const waitForRequest = async (request: IDBRequest) => {
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    request.addEventListener("success", () => {
        // SAFETY: IDBRequest.result is the opaque stored value; callers validate it at this boundary.
        resolve(request.result as unknown);
    });
    request.addEventListener("error", () => {
        reject(
            request.error ??
                new BrowserStorageError("A browser storage request failed.")
        );
    });

    return await promise;
};

const transactionDone = async (transaction: IDBTransaction) => {
    const { promise, resolve, reject } = Promise.withResolvers<undefined>();
    transaction.addEventListener("complete", () => {
        resolve(undefined);
    });
    transaction.addEventListener("abort", () => {
        reject(
            transaction.error ??
                new BrowserStorageError(
                    "The browser storage transaction was aborted."
                )
        );
    });
    transaction.addEventListener("error", () => {
        reject(
            transaction.error ??
                new BrowserStorageError(
                    "The browser storage transaction failed."
                )
        );
    });
    await promise;
};

const readStoredPlaceholders = (
    value: readonly PlaceholderInput[],
    pageId: string
) => {
    const placeholders: Data[] = [];

    for (const item of value) {
        const result = parseStoredPlaceholder(item);

        if ("error" in result) {
            throw new BrowserStorageError(
                `Stored browser content for page "${pageId}" is not valid: ${result.error}`
            );
        }

        placeholders.push(result.data);
    }

    return placeholders;
};

const readPageRecord = (raw: StoredPageRecord | undefined, pageId: string) => {
    if (raw === undefined) {
        return { pageId, draft: [], published: [] };
    }

    if (raw.version !== BROWSER_PAGE_RECORD_VERSION || raw.pageId !== pageId) {
        throw storedPageError(pageId);
    }

    const { draft } = raw;
    const { published } = raw;

    if (
        !isPlaceholderPayloadList(draft) ||
        !isPlaceholderPayloadList(published)
    ) {
        throw storedPageError(pageId);
    }

    return {
        pageId,
        draft: readStoredPlaceholders(draft, pageId),
        published: readStoredPlaceholders(published, pageId),
    };
};

const validatePlaceholders = (placeholders: readonly Data[]) => {
    const result: Data[] = [];

    for (const item of placeholders) {
        const parsed = parseStoredPlaceholder(item);

        if ("error" in parsed) {
            throw new BrowserStorageError(parsed.error);
        }

        result.push(parsed.data);
    }

    return result;
};

const collectAssetIds = (placeholders: readonly Data[]) => {
    const assetIds = new Set<string>();

    for (const data of placeholders) {
        if (data.type !== PLACEHOLDER_TYPE_ENUM.IMAGE) {
            continue;
        }

        const assetId = parseBrowserAssetUrl(data.url);

        if (assetId !== null) {
            assetIds.add(assetId);
        }
    }

    return assetIds;
};

const collectPageAssetIds = (page: BrowserPageRecord) => {
    const assetIds = collectAssetIds(page.draft);

    for (const assetId of collectAssetIds(page.published)) {
        assetIds.add(assetId);
    }

    return assetIds;
};

const collectRawAssetIds = (raw: StoredPageRecord) => {
    const assetIds = new Set<string>();

    for (const key of ["draft", "published"] as const) {
        const placeholders = raw[key];

        if (!isPlaceholderPayloadList(placeholders)) {
            continue;
        }

        for (const item of placeholders) {
            if (
                isStoredPlaceholderReference(item) &&
                item.type === PLACEHOLDER_TYPE_ENUM.IMAGE &&
                isString(item.url)
            ) {
                const assetId = parseBrowserAssetUrl(item.url);

                if (assetId !== null) {
                    assetIds.add(assetId);
                }
            }
        }
    }

    return assetIds;
};

const difference = (left: ReadonlySet<string>, right: ReadonlySet<string>) => {
    const result = new Set<string>();

    for (const value of left) {
        if (!right.has(value)) {
            result.add(value);
        }
    }

    return result;
};

const createRecord = (
    pageId: string,
    draft: readonly Data[],
    published: readonly Data[]
) => ({
    version: BROWSER_PAGE_RECORD_VERSION,
    pageId,
    draft: draft.map(clonePlaceholderData),
    published: published.map(clonePlaceholderData),
});

const parseAsset = (raw: StoredAssetRecord, assetId: string) => {
    const { blob } = raw;
    const { filename } = raw;
    const { contentType } = raw;
    const { size } = raw;
    const { createdAt } = raw;

    if (
        raw.id !== assetId ||
        !isString(filename) ||
        !isString(contentType) ||
        !isNumber(size) ||
        !isString(createdAt) ||
        !(blob instanceof Blob)
    ) {
        throw new BrowserStorageError("A stored browser asset is not valid.");
    }

    return {
        id: assetId,
        blob,
        filename,
        contentType,
        size,
        createdAt,
    } satisfies BrowserAsset;
};

const deleteUnreferencedAssets = async (
    stores: TransactionStores,
    candidates: ReadonlySet<string>
) => {
    if (candidates.size === 0) {
        return;
    }

    const allPages = await waitForRequest(stores.pages.getAll());
    const referenced = new Set<string>();

    if (Array.isArray(allPages)) {
        for (const raw of allPages) {
            if (isRecordValue(raw)) {
                for (const assetId of collectRawAssetIds(raw)) {
                    referenced.add(assetId);
                }
            }
        }
    }

    const deletions: Promise<unknown>[] = [];

    for (const assetId of candidates) {
        if (!referenced.has(assetId)) {
            deletions.push(waitForRequest(stores.assets.delete(assetId)));
        }
    }

    await Promise.all(deletions);
};

/**
 * Creates a Page store backed by IndexedDB for Browser editing.
 *
 * Page content stores Browser assets as stable `browser-asset:<id>` references;
 * use `connectBrowserRaurus` to translate them to object URLs at the Provider
 * boundary.
 */
export const createIndexedDbBrowserStore = (
    options: IndexedDbBrowserStoreOptions = {}
) => {
    const databaseName = options.databaseName ?? DEFAULT_BROWSER_DATABASE_NAME;

    const factory =
        options.indexedDB ??
        (typeof indexedDB === "undefined" ? undefined : indexedDB);

    let database: IDBDatabase | null = null;
    let opening: Promise<IDBDatabase> | null = null;

    const openDatabase = async () => {
        if (database !== null) {
            return database;
        }

        if (opening !== null) {
            return await opening;
        }

        if (factory === undefined) {
            throw new BrowserStorageError(
                "IndexedDB is not available in this browser. Browser editing requires browser storage support."
            );
        }

        const { promise, resolve, reject } =
            Promise.withResolvers<IDBDatabase>();

        let request: IDBOpenDBRequest;

        try {
            request = factory.open(databaseName, BROWSER_DATABASE_VERSION);
        } catch (error) {
            reject(
                new BrowserStorageError(
                    "Browser storage could not be opened.",
                    { cause: error }
                )
            );

            return await promise;
        }

        request.addEventListener("upgradeneeded", () => {
            const db = request.result;

            if (!db.objectStoreNames.contains(PAGES_STORE_NAME)) {
                db.createObjectStore(PAGES_STORE_NAME, {
                    keyPath: "pageId",
                });
            }

            if (!db.objectStoreNames.contains(ASSETS_STORE_NAME)) {
                db.createObjectStore(ASSETS_STORE_NAME, {
                    keyPath: "id",
                });
            }
        });
        request.addEventListener("blocked", () => {
            reject(
                new BrowserStorageError(
                    "Browser storage is blocked by another tab. Close other tabs using this site and try again."
                )
            );
        });
        request.addEventListener("error", () => {
            reject(toStorageError(request.error, "open browser storage"));
        });
        request.addEventListener("success", () => {
            const db = request.result;
            database = db;
            db.addEventListener("versionchange", () => {
                db.close();

                if (database === db) {
                    database = null;
                }
            });
            resolve(db);
        });

        opening = promise;

        const clearOpening = () => {
            opening = null;
        };

        void promise.catch(() => false).finally(clearOpening);

        return await promise;
    };

    const runTransaction = async <T>(
        mode: IDBTransactionMode,
        operation: string,
        run: (stores: TransactionStores) => Promise<T>
    ) => {
        const db = await openDatabase();
        let transaction: IDBTransaction;

        try {
            transaction = db.transaction(
                [PAGES_STORE_NAME, ASSETS_STORE_NAME],
                mode
            );
        } catch (error) {
            throw toStorageError(error, operation);
        }

        const stores: TransactionStores = {
            pages: transaction.objectStore(PAGES_STORE_NAME),
            assets: transaction.objectStore(ASSETS_STORE_NAME),
        };

        const done = transactionDone(transaction);
        void done.catch(() => false);

        try {
            const result = await run(stores);
            await done;

            return result;
        } catch (error) {
            try {
                transaction.abort();
            } catch (abortError: unknown) {
                if (!(
                    abortError instanceof DOMException &&
                    abortError.name === "InvalidStateError"
                )) {
                    throw new BrowserStorageError(
                        "The browser storage transaction could not be aborted.",
                        { cause: abortError }
                    );
                }
            }

            await done.catch(() => false);
            throw toStorageError(error, operation);
        }
    };

    const loadPage = async (rawPageId: string) => {
        const pageId = normalizeBrowserPageId(rawPageId);

        return await runTransaction(
            "readonly",
            "load browser content",
            async (stores) => {
                const raw = await waitForRequest(stores.pages.get(pageId));

                if (!isStoredPageValue(raw)) {
                    throw storedPageError(pageId);
                }

                return readPageRecord(raw, pageId);
            }
        );
    };

    const saveDraft = async (rawPageId: string, draft: readonly Data[]) => {
        const pageId = normalizeBrowserPageId(rawPageId);
        const validatedDraft = validatePlaceholders(draft);
        await runTransaction(
            "readwrite",
            "save the browser draft",
            async (stores) => {
                const raw = await waitForRequest(stores.pages.get(pageId));

                if (!isStoredPageValue(raw)) {
                    throw storedPageError(pageId);
                }

                const previous = readPageRecord(raw, pageId);
                const previousAssetIds = collectPageAssetIds(previous);

                const record = createRecord(
                    pageId,
                    validatedDraft,
                    previous.published
                );

                await waitForRequest(stores.pages.put(record));

                const currentAssetIds = collectPageAssetIds({
                    pageId,
                    draft: validatedDraft,
                    published: previous.published,
                });

                await deleteUnreferencedAssets(
                    stores,
                    difference(previousAssetIds, currentAssetIds)
                );
            }
        );
    };

    const publishPage = async (rawPageId: string) => {
        const pageId = normalizeBrowserPageId(rawPageId);

        return await runTransaction(
            "readwrite",
            "publish browser content",
            async (stores) => {
                const raw = await waitForRequest(stores.pages.get(pageId));

                if (!isStoredPageValue(raw)) {
                    throw storedPageError(pageId);
                }

                const previous = readPageRecord(raw, pageId);

                if (placeholderListsEqual(previous.draft, previous.published)) {
                    return false;
                }

                const nextPublished = previous.draft.map(clonePlaceholderData);
                const previousAssetIds = collectPageAssetIds(previous);

                const record = createRecord(
                    pageId,
                    previous.draft,
                    nextPublished
                );

                await waitForRequest(stores.pages.put(record));

                const currentAssetIds = collectPageAssetIds({
                    pageId,
                    draft: previous.draft,
                    published: nextPublished,
                });

                await deleteUnreferencedAssets(
                    stores,
                    difference(previousAssetIds, currentAssetIds)
                );

                return true;
            }
        );
    };

    const clearPage = async (rawPageId: string) => {
        const pageId = normalizeBrowserPageId(rawPageId);
        await runTransaction(
            "readwrite",
            "clear browser content",
            async (stores) => {
                const raw = await waitForRequest(stores.pages.get(pageId));

                const previousAssetIds = isRecordValue(raw)
                    ? collectRawAssetIds(raw)
                    : new Set<string>();

                await waitForRequest(stores.pages.delete(pageId));
                await deleteUnreferencedAssets(stores, previousAssetIds);
            }
        );
    };

    const createAsset = async (
        blob: Blob,
        details: BrowserAssetDetails = {}
    ) => {
        if (!(blob instanceof Blob)) {
            throw new TypeError("A browser asset must be a Blob or File.");
        }

        const filename =
            details.filename ??
            (typeof File !== "undefined" && blob instanceof File
                ? blob.name
                : "");

        const asset: BrowserAsset = {
            id: crypto.randomUUID(),
            blob,
            filename,
            contentType: blob.type,
            size: blob.size,
            createdAt: new Date().toISOString(),
        };

        await runTransaction(
            "readwrite",
            "store the browser asset",
            async (stores) => {
                await waitForRequest(stores.assets.put(asset));
            }
        );

        return asset;
    };

    const getAsset = async (assetId: string) =>
        await runTransaction(
            "readonly",
            "read the browser asset",
            async (stores) => {
                const raw = await waitForRequest(stores.assets.get(assetId));

                if (raw === undefined) {
                    return null;
                }

                if (!isStoredAssetRecord(raw)) {
                    throw new BrowserStorageError(
                        "A stored browser asset is not valid."
                    );
                }

                return parseAsset(raw, assetId);
            }
        );

    const deleteAsset = async (assetId: string) => {
        await runTransaction(
            "readwrite",
            "delete the browser asset",
            async (stores) => {
                await waitForRequest(stores.assets.delete(assetId));
            }
        );
    };

    const close = () => {
        if (database !== null) {
            database.close();
            database = null;
        }
    };

    return {
        loadPage,
        saveDraft,
        publishPage,
        clearPage,
        createAsset,
        getAsset,
        deleteAsset,
        close,
    };
};

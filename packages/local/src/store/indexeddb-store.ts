import { PLACEHOLDER_TYPE_ENUM } from "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";

import { parseLocalAssetUrl } from "@/assets/local-asset-url";
import { normalizeLocalPageId } from "@/page-id";
import {
    clonePlaceholderData,
    parseStoredPlaceholder,
    placeholderListsEqual,
} from "@/placeholders/data";

import {
    ASSETS_STORE_NAME,
    DEFAULT_LOCAL_DATABASE_NAME,
    LOCAL_DATABASE_VERSION,
    LOCAL_PAGE_RECORD_VERSION,
    PAGES_STORE_NAME,
} from "./constants";
import { LocalStorageError } from "./errors";
import type {
    LocalAsset,
    LocalAssetDetails,
    LocalPageRecord,
    LocalPageStore,
} from "./types";

export interface IndexedDbLocalStoreOptions {
    databaseName?: string;
    indexedDB?: IDBFactory;
}

interface TransactionStores {
    pages: IDBObjectStore;
    assets: IDBObjectStore;
}

interface StoredPageRecord {
    version: number;
    pageId: string;
    draft: Data[];
    published: Data[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const toStorageError = (
    error: unknown,
    operation: string
): LocalStorageError => {
    if (error instanceof LocalStorageError) {
        return error;
    }

    if (error instanceof DOMException) {
        if (error.name === "QuotaExceededError") {
            return new LocalStorageError(
                "Browser storage is full. Clear local content or free up browser space, then try again.",
                { cause: error }
            );
        }

        if (error.name === "SecurityError") {
            return new LocalStorageError(
                "Browser storage is unavailable in this context. Check browser privacy settings and try again.",
                { cause: error }
            );
        }
    }

    const detail =
        error instanceof Error && error.message.length > 0
            ? ` ${error.message}`
            : "";

    return new LocalStorageError(
        `Could not ${operation} in browser storage.${detail}`,
        { cause: error }
    );
};

const waitForRequest = async (request: IDBRequest): Promise<unknown> => {
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    request.addEventListener("success", () => {
        resolve(request.result as unknown);
    });
    request.addEventListener("error", () => {
        reject(
            request.error ??
                new LocalStorageError("A browser storage request failed.")
        );
    });

    return await promise;
};

const transactionDone = async (
    transaction: IDBTransaction
): Promise<undefined> => {
    const { promise, resolve, reject } = Promise.withResolvers<undefined>();
    transaction.addEventListener("complete", () => {
        resolve(undefined);
    });
    transaction.addEventListener("abort", () => {
        reject(
            transaction.error ??
                new LocalStorageError(
                    "The browser storage transaction was aborted."
                )
        );
    });
    transaction.addEventListener("error", () => {
        reject(
            transaction.error ??
                new LocalStorageError("The browser storage transaction failed.")
        );
    });
    await promise;
};

const readStoredPlaceholders = (value: unknown, pageId: string): Data[] => {
    if (!Array.isArray(value)) {
        throw new LocalStorageError(
            `Stored local content for page "${pageId}" is not valid.`
        );
    }

    const placeholders: Data[] = [];

    for (const item of value) {
        const result = parseStoredPlaceholder(item);

        if ("error" in result) {
            throw new LocalStorageError(
                `Stored local content for page "${pageId}" is not valid: ${result.error}`
            );
        }

        placeholders.push(result.data);
    }

    return placeholders;
};

const readPageRecord = (raw: unknown, pageId: string): LocalPageRecord => {
    if (raw === undefined) {
        return { pageId, draft: [], published: [] };
    }

    if (
        !isRecord(raw) ||
        raw["version"] !== LOCAL_PAGE_RECORD_VERSION ||
        raw["pageId"] !== pageId
    ) {
        throw new LocalStorageError(
            `Stored local content for page "${pageId}" is not valid.`
        );
    }

    return {
        pageId,
        draft: readStoredPlaceholders(raw["draft"], pageId),
        published: readStoredPlaceholders(raw["published"], pageId),
    };
};

const validatePlaceholders = (placeholders: readonly Data[]): Data[] => {
    const result: Data[] = [];

    for (const item of placeholders) {
        const parsed = parseStoredPlaceholder(item);

        if ("error" in parsed) {
            throw new LocalStorageError(parsed.error);
        }

        result.push(parsed.data);
    }

    return result;
};

const collectAssetIds = (placeholders: readonly Data[]): Set<string> => {
    const assetIds = new Set<string>();

    for (const data of placeholders) {
        if (data.type !== PLACEHOLDER_TYPE_ENUM.IMAGE) {
            continue;
        }

        const assetId = parseLocalAssetUrl(data.url);

        if (assetId !== null) {
            assetIds.add(assetId);
        }
    }

    return assetIds;
};

const collectPageAssetIds = (page: LocalPageRecord): Set<string> => {
    const assetIds = collectAssetIds(page.draft);

    for (const assetId of collectAssetIds(page.published)) {
        assetIds.add(assetId);
    }

    return assetIds;
};

const collectRawAssetIds = (raw: unknown): Set<string> => {
    const assetIds = new Set<string>();

    if (!isRecord(raw)) {
        return assetIds;
    }

    for (const key of ["draft", "published"]) {
        const placeholders = raw[key];

        if (!Array.isArray(placeholders)) {
            continue;
        }

        for (const item of placeholders) {
            if (
                isRecord(item) &&
                item["type"] === PLACEHOLDER_TYPE_ENUM.IMAGE &&
                typeof item["url"] === "string"
            ) {
                const assetId = parseLocalAssetUrl(item["url"]);

                if (assetId !== null) {
                    assetIds.add(assetId);
                }
            }
        }
    }

    return assetIds;
};

const difference = (
    left: ReadonlySet<string>,
    right: ReadonlySet<string>
): Set<string> => {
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
): StoredPageRecord => ({
    version: LOCAL_PAGE_RECORD_VERSION,
    pageId,
    draft: draft.map(clonePlaceholderData),
    published: published.map(clonePlaceholderData),
});

const parseAsset = (raw: unknown, assetId: string): LocalAsset => {
    if (
        !isRecord(raw) ||
        raw["id"] !== assetId ||
        typeof raw["filename"] !== "string" ||
        typeof raw["contentType"] !== "string" ||
        typeof raw["size"] !== "number" ||
        typeof raw["createdAt"] !== "string" ||
        !(raw["blob"] instanceof Blob)
    ) {
        throw new LocalStorageError("A stored local image is not valid.");
    }

    return {
        id: assetId,
        blob: raw["blob"],
        filename: raw["filename"],
        contentType: raw["contentType"],
        size: raw["size"],
        createdAt: raw["createdAt"],
    };
};

const deleteUnreferencedAssets = async (
    stores: TransactionStores,
    candidates: ReadonlySet<string>
): Promise<void> => {
    if (candidates.size === 0) {
        return;
    }

    const allPages = await waitForRequest(stores.pages.getAll());
    const referenced = new Set<string>();

    if (Array.isArray(allPages)) {
        for (const raw of allPages) {
            for (const assetId of collectRawAssetIds(raw)) {
                referenced.add(assetId);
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
 * Creates a Page store backed by IndexedDB for Local editing.
 *
 * Page content stores Local assets as stable `local-asset:<id>` references;
 * use `connectLocalRaurus` to translate them to object URLs at the Provider
 * boundary.
 */
export const createIndexedDbLocalStore = (
    options: IndexedDbLocalStoreOptions = {}
): LocalPageStore => {
    const databaseName = options.databaseName ?? DEFAULT_LOCAL_DATABASE_NAME;

    const factory =
        options.indexedDB ??
        (typeof indexedDB === "undefined" ? undefined : indexedDB);

    let database: IDBDatabase | null = null;
    let opening: Promise<IDBDatabase> | null = null;

    const openDatabase = async (): Promise<IDBDatabase> => {
        if (database !== null) {
            return database;
        }

        if (opening !== null) {
            return await opening;
        }

        if (factory === undefined) {
            throw new LocalStorageError(
                "IndexedDB is not available in this browser. Local editing requires browser storage support."
            );
        }

        const { promise, resolve, reject } =
            Promise.withResolvers<IDBDatabase>();

        let request: IDBOpenDBRequest;

        try {
            request = factory.open(databaseName, LOCAL_DATABASE_VERSION);
        } catch (error) {
            reject(
                new LocalStorageError(
                    "Local browser storage could not be opened.",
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
                new LocalStorageError(
                    "Local browser storage is blocked by another tab. Close other tabs using this site and try again."
                )
            );
        });
        request.addEventListener("error", () => {
            reject(toStorageError(request.error, "open local browser storage"));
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

        const clearOpening = (): void => {
            opening = null;
        };

        void promise.catch(() => false).finally(clearOpening);

        return await promise;
    };

    const runTransaction = async <T>(
        mode: IDBTransactionMode,
        operation: string,
        run: (stores: TransactionStores) => Promise<T>
    ): Promise<T> => {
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
            } catch {
                // The transaction already completed or aborted.
            }

            await done.catch(() => false);
            throw toStorageError(error, operation);
        }
    };

    const loadPage = async (rawPageId: string): Promise<LocalPageRecord> => {
        const pageId = normalizeLocalPageId(rawPageId);

        return await runTransaction(
            "readonly",
            "load local content",
            async (stores) => {
                const raw = await waitForRequest(stores.pages.get(pageId));

                return readPageRecord(raw, pageId);
            }
        );
    };

    const saveDraft = async (
        rawPageId: string,
        draft: readonly Data[]
    ): Promise<void> => {
        const pageId = normalizeLocalPageId(rawPageId);
        const validatedDraft = validatePlaceholders(draft);
        await runTransaction(
            "readwrite",
            "save the local draft",
            async (stores) => {
                const raw = await waitForRequest(stores.pages.get(pageId));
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

    const publishPage = async (rawPageId: string): Promise<boolean> => {
        const pageId = normalizeLocalPageId(rawPageId);

        return await runTransaction(
            "readwrite",
            "publish local content",
            async (stores) => {
                const raw = await waitForRequest(stores.pages.get(pageId));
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

    const clearPage = async (rawPageId: string): Promise<void> => {
        const pageId = normalizeLocalPageId(rawPageId);
        await runTransaction(
            "readwrite",
            "clear local content",
            async (stores) => {
                const raw = await waitForRequest(stores.pages.get(pageId));
                const previousAssetIds = collectRawAssetIds(raw);
                await waitForRequest(stores.pages.delete(pageId));
                await deleteUnreferencedAssets(stores, previousAssetIds);
            }
        );
    };

    const createAsset = async (
        blob: Blob,
        details: LocalAssetDetails = {}
    ): Promise<LocalAsset> => {
        if (!(blob instanceof Blob)) {
            throw new TypeError("A local image asset must be a Blob or File.");
        }

        const filename =
            details.filename ??
            (typeof File !== "undefined" && blob instanceof File
                ? blob.name
                : "");

        const asset: LocalAsset = {
            id: crypto.randomUUID(),
            blob,
            filename,
            contentType: blob.type,
            size: blob.size,
            createdAt: new Date().toISOString(),
        };

        await runTransaction(
            "readwrite",
            "store the local image",
            async (stores) => {
                await waitForRequest(stores.assets.put(asset));
            }
        );

        return asset;
    };

    const getAsset = async (assetId: string): Promise<LocalAsset | null> =>
        await runTransaction(
            "readonly",
            "read the local image",
            async (stores) => {
                const raw = await waitForRequest(stores.assets.get(assetId));

                return raw === undefined ? null : parseAsset(raw, assetId);
            }
        );

    const deleteAsset = async (assetId: string): Promise<void> => {
        await runTransaction(
            "readwrite",
            "delete the local image",
            async (stores) => {
                await waitForRequest(stores.assets.delete(assetId));
            }
        );
    };

    const close = (): void => {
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

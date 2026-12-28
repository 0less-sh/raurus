import type { Data } from "../placeholders";
import { cloneData, parseData, placeholdersEqual } from "../placeholders";
import {
    ASSET_COLLECTION,
    ASSET_STATUS_ENUM,
    META_COLLECTION,
    PLACEHOLDER_COLLECTION,
    PUBLISHED_COLLECTION,
} from "./constants";
import type {
    AssetRecord,
    ContentRepository,
    PageSummary,
    PublishPageResult,
    PublishedPageSnapshot,
} from "./types";

export interface MongoUpdateResultLike {
    acknowledged?: boolean;
}

export interface MongoCursorLike {
    toArray: () => Promise<Record<string, unknown>[]>;
}

export interface MongoCollectionLike {
    find: (filter: Record<string, unknown>) => MongoCursorLike;
    findOne: (
        filter: Record<string, unknown>
    ) => Promise<Record<string, unknown> | null>;
    updateOne: (
        filter: Record<string, unknown>,
        update: Record<string, unknown>,
        options?: { upsert?: boolean }
    ) => Promise<MongoUpdateResultLike>;
    deleteOne: (
        filter: Record<string, unknown>
    ) => Promise<MongoUpdateResultLike>;
    createIndex: (
        keys: Record<string, 1 | -1>,
        options?: { unique?: boolean }
    ) => Promise<unknown>;
}

export interface MongoDatabaseLike {
    collection: (name: string) => MongoCollectionLike;
}

const parseAssetDoc = (doc: Record<string, unknown>): AssetRecord => ({
    id: String(doc["_id"]),
    objectKey: String(doc["objectKey"]),
    status:
        doc["status"] === ASSET_STATUS_ENUM.READY
            ? ASSET_STATUS_ENUM.READY
            : ASSET_STATUS_ENUM.PENDING,
    contentType: String(doc["contentType"]),
    size: typeof doc["size"] === "number" ? doc["size"] : null,
    filename: typeof doc["filename"] === "string" ? doc["filename"] : null,
    pageId: typeof doc["pageId"] === "string" ? doc["pageId"] : null,
    placeholderId:
        typeof doc["placeholderId"] === "string" ? doc["placeholderId"] : null,
    url: typeof doc["url"] === "string" ? doc["url"] : null,
    createdAt: String(doc["createdAt"]),
    updatedAt: String(doc["updatedAt"]),
});

const parsePlaceholderDoc = (doc: Record<string, unknown>): Data => {
    const data = parseData(doc["data"]);

    if (data === null) {
        throw new Error("Stored placeholder data is invalid.");
    }

    return cloneData(data);
};

const parsePublishedDoc = (
    doc: Record<string, unknown>
): PublishedPageSnapshot => {
    const { snapshot } = doc;

    if (!Array.isArray(snapshot)) {
        throw new TypeError("Stored published snapshot is invalid.");
    }

    const placeholders: Data[] = [];

    for (const item of snapshot) {
        const data = parseData(item);

        if (data === null) {
            throw new Error("Stored published snapshot is invalid.");
        }

        placeholders.push(cloneData(data));
    }

    return {
        pageId: String(doc["_id"]),
        placeholders,
        revision: typeof doc["revision"] === "number" ? doc["revision"] : 1,
        publishedAt: String(doc["publishedAt"]),
    };
};

export const mongoRepository = (db: MongoDatabaseLike): ContentRepository => {
    const placeholders = db.collection(PLACEHOLDER_COLLECTION);
    const assets = db.collection(ASSET_COLLECTION);
    const published = db.collection(PUBLISHED_COLLECTION);
    const meta = db.collection(META_COLLECTION);
    let indexesReady: Promise<void> | undefined;

    const bootstrapPublished = async (): Promise<void> => {
        const marker = await meta.findOne({
            _id: "published_bootstrap_v1",
        });

        if (marker !== null) {
            return;
        }

        const docs = await placeholders.find({}).toArray();
        const byPage = new Map<string, Record<string, unknown>[]>();

        for (const doc of docs) {
            const { pageId } = doc;

            if (typeof pageId !== "string") {
                continue;
            }

            const existing = byPage.get(pageId);

            if (existing === undefined) {
                byPage.set(pageId, [doc]);
            } else {
                existing.push(doc);
            }
        }

        const publishedDocs = await published.find({}).toArray();

        const publishedIds = new Set(
            publishedDocs.map((doc) => String(doc["_id"]))
        );

        const publishedAt = new Date().toISOString();

        for (const [pageId, pageDocs] of byPage) {
            if (publishedIds.has(pageId)) {
                continue;
            }

            // oxlint-disable-next-line eslint/no-await-in-loop -- sequential bootstrap writes
            await published.updateOne(
                { _id: pageId },
                {
                    $set: {
                        snapshot: pageDocs.map(parsePlaceholderDoc),
                        revision: 1,
                        publishedAt,
                    },
                },
                { upsert: true }
            );
        }

        await meta.updateOne(
            { _id: "published_bootstrap_v1" },
            { $set: { value: "1" } },
            { upsert: true }
        );
    };

    const initializeIndexes = async (): Promise<void> => {
        try {
            await placeholders.createIndex(
                { pageId: 1, placeholderId: 1 },
                { unique: true }
            );
            await bootstrapPublished();
        } catch (error: unknown) {
            indexesReady = undefined;
            throw error;
        }
    };

    const ensureIndexes = async (): Promise<void> => {
        indexesReady ??= initializeIndexes();
        await indexesReady;
    };

    return {
        listPages: async (): Promise<PageSummary[]> => {
            await ensureIndexes();
            const docs = await placeholders.find({}).toArray();
            const counts = new Map<string, number>();

            for (const doc of docs) {
                const { pageId } = doc;

                if (typeof pageId === "string") {
                    counts.set(pageId, (counts.get(pageId) ?? 0) + 1);
                }
            }

            const publishedDocs = await published.find({}).toArray();

            for (const doc of publishedDocs) {
                const pageId = String(doc["_id"]);

                if (!counts.has(pageId)) {
                    counts.set(pageId, 0);
                }
            }

            return [...counts.entries()]
                .map(([pageId, placeholderCount]) => ({
                    pageId,
                    placeholderCount,
                }))
                .toSorted((left, right) =>
                    left.pageId.localeCompare(right.pageId)
                );
        },

        listPlaceholders: async (pageId) => {
            await ensureIndexes();
            const docs = await placeholders.find({ pageId }).toArray();

            return docs.map(parsePlaceholderDoc);
        },

        savePlaceholder: async (pageId, data) => {
            await ensureIndexes();
            await placeholders.updateOne(
                { pageId, placeholderId: data.placeholder_id },
                {
                    $set: {
                        pageId,
                        placeholderId: data.placeholder_id,
                        data: cloneData(data),
                        updatedAt: new Date().toISOString(),
                    },
                },
                { upsert: true }
            );
        },

        deletePlaceholder: async (pageId, placeholderId) => {
            await placeholders.deleteOne({ pageId, placeholderId });
        },

        getPublishedPage: async (pageId) => {
            await ensureIndexes();
            const doc = await published.findOne({ _id: pageId });

            return doc === null ? null : parsePublishedDoc(doc);
        },

        publishPage: async (pageId): Promise<PublishPageResult> => {
            await ensureIndexes();
            const docs = await placeholders.find({ pageId }).toArray();
            const draft = docs.map(parsePlaceholderDoc);
            const existing = await published.findOne({ _id: pageId });

            const snapshot =
                existing === null ? null : parsePublishedDoc(existing);

            if (
                snapshot !== null &&
                placeholdersEqual(snapshot.placeholders, draft)
            ) {
                return {
                    pageId: snapshot.pageId,
                    placeholders: snapshot.placeholders.map((item) =>
                        cloneData(item)
                    ),
                    revision: snapshot.revision,
                    publishedAt: snapshot.publishedAt,
                    published: false,
                };
            }

            if (snapshot === null && draft.length === 0) {
                return {
                    pageId,
                    placeholders: [],
                    revision: 0,
                    publishedAt: null,
                    published: false,
                };
            }

            const revision = (snapshot?.revision ?? 0) + 1;
            const publishedAt = new Date().toISOString();
            await published.updateOne(
                { _id: pageId },
                {
                    $set: {
                        snapshot: draft,
                        revision,
                        publishedAt,
                    },
                },
                { upsert: true }
            );

            return {
                pageId,
                placeholders: draft.map((item) => cloneData(item)),
                revision,
                publishedAt,
                published: true,
            };
        },

        getAsset: async (id) => {
            const doc = await assets.findOne({ _id: id });

            return doc === null ? null : parseAssetDoc(doc);
        },

        saveAsset: async (asset) => {
            const document: Record<string, unknown> = { ...asset };
            delete document["id"];
            await assets.updateOne(
                { _id: asset.id },
                { $set: document },
                { upsert: true }
            );
        },

        deleteAsset: async (id) => {
            await assets.deleteOne({ _id: id });
        },
    };
};

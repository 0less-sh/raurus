import type { Data } from "../placeholders";
import { cloneData, parseData, placeholdersEqual } from "../placeholders";
import {
    ASSET_COLLECTION,
    ASSET_STATUS_ENUM,
    META_COLLECTION,
    PLACEHOLDER_COLLECTION,
    PUBLISHED_COLLECTION,
} from "./constants";
import type { ContentRepository } from "./types";

export type MongoScalar = string | number | boolean | null;

export type MongoFieldValue = MongoScalar | Data | readonly Data[];

export type MongoDocument = Readonly<Record<string, MongoFieldValue>>;

export type MongoFilter = Readonly<Record<string, MongoScalar>>;

export interface MongoUpdateLike {
    $set: MongoDocument;
}

export interface MongoUpdateResultLike {
    acknowledged?: boolean;
}

export interface MongoCursorLike {
    toArray: () => Promise<MongoDocument[]>;
}

export interface MongoCollectionLike {
    find: (filter: MongoFilter) => MongoCursorLike;
    findOne: (filter: MongoFilter) => Promise<MongoDocument | null>;
    updateOne: (
        filter: MongoFilter,
        update: MongoUpdateLike,
        options?: { upsert?: boolean }
    ) => Promise<MongoUpdateResultLike>;
    deleteOne: (filter: MongoFilter) => Promise<MongoUpdateResultLike>;
    createIndex: (
        keys: Readonly<Record<string, 1 | -1>>,
        options?: { unique?: boolean }
    ) => Promise<string>;
}

export interface MongoDatabaseLike {
    collection: (name: string) => MongoCollectionLike;
}

const isStringValue = (value: MongoFieldValue | undefined): value is string =>
    typeof value === "string";

const isNumberValue = (value: MongoFieldValue | undefined): value is number =>
    typeof value === "number";

const isDataArray = (
    value: MongoFieldValue | undefined
): value is readonly Data[] => Array.isArray(value);

const readStringField = (doc: MongoDocument, field: string) => {
    const value = doc[field];

    if (!isStringValue(value)) {
        throw new TypeError(`Stored ${field} is not a string.`);
    }

    return value;
};

const parseAssetDoc = (doc: MongoDocument) => ({
    id: readStringField(doc, "_id"),
    objectKey: readStringField(doc, "objectKey"),
    status:
        doc["status"] === ASSET_STATUS_ENUM.READY
            ? ASSET_STATUS_ENUM.READY
            : ASSET_STATUS_ENUM.PENDING,
    contentType: readStringField(doc, "contentType"),
    size: isNumberValue(doc["size"]) ? doc["size"] : null,
    filename: isStringValue(doc["filename"]) ? doc["filename"] : null,
    pageId: isStringValue(doc["pageId"]) ? doc["pageId"] : null,
    placeholderId: isStringValue(doc["placeholderId"])
        ? doc["placeholderId"]
        : null,
    url: isStringValue(doc["url"]) ? doc["url"] : null,
    createdAt: readStringField(doc, "createdAt"),
    updatedAt: readStringField(doc, "updatedAt"),
});

const parsePlaceholderDoc = (doc: MongoDocument) => {
    const data = parseData(doc["data"]);

    if (data === null) {
        throw new Error("Stored placeholder data is invalid.");
    }

    return cloneData(data);
};

const parsePublishedDoc = (doc: MongoDocument) => {
    const { snapshot } = doc;

    if (!isDataArray(snapshot)) {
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
        pageId: readStringField(doc, "_id"),
        placeholders,
        revision: isNumberValue(doc["revision"]) ? doc["revision"] : 1,
        publishedAt: readStringField(doc, "publishedAt"),
    };
};

export const mongoRepository = (db: MongoDatabaseLike) => {
    const placeholders = db.collection(PLACEHOLDER_COLLECTION);
    const assets = db.collection(ASSET_COLLECTION);
    const published = db.collection(PUBLISHED_COLLECTION);
    const meta = db.collection(META_COLLECTION);
    let indexesReady: Promise<void> | undefined;

    const bootstrapPublished = async () => {
        const marker = await meta.findOne({
            _id: "published_bootstrap_v1",
        });

        if (marker !== null) {
            return;
        }

        const docs = await placeholders.find({}).toArray();
        const byPage = new Map<string, MongoDocument[]>();

        for (const doc of docs) {
            const { pageId } = doc;

            if (!isStringValue(pageId)) {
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
            publishedDocs.map((doc) => readStringField(doc, "_id"))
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

    const initializeIndexes = async () => {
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

    const ensureIndexes = async () => {
        indexesReady ??= initializeIndexes();
        await indexesReady;
    };

    const repository: ContentRepository = {
        listPages: async () => {
            await ensureIndexes();
            const docs = await placeholders.find({}).toArray();
            const counts = new Map<string, number>();

            for (const doc of docs) {
                const { pageId } = doc;

                if (isStringValue(pageId)) {
                    counts.set(pageId, (counts.get(pageId) ?? 0) + 1);
                }
            }

            const publishedDocs = await published.find({}).toArray();

            for (const doc of publishedDocs) {
                const pageId = readStringField(doc, "_id");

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

        publishPage: async (pageId) => {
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
            await assets.updateOne(
                { _id: asset.id },
                {
                    $set: {
                        objectKey: asset.objectKey,
                        status: asset.status,
                        contentType: asset.contentType,
                        size: asset.size,
                        filename: asset.filename,
                        pageId: asset.pageId,
                        placeholderId: asset.placeholderId,
                        url: asset.url,
                        createdAt: asset.createdAt,
                        updatedAt: asset.updatedAt,
                    },
                },
                { upsert: true }
            );
        },

        deleteAsset: async (id) => {
            await assets.deleteOne({ _id: id });
        },
    };

    return repository;
};

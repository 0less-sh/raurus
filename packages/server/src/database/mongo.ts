import type { Data } from "../placeholders";
import { cloneData, parseData } from "../placeholders";
import type { AssetRecord, ContentRepository, PageSummary } from "./types";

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

const PLACEHOLDER_COLLECTION = "raurus_placeholders";
const ASSET_COLLECTION = "raurus_assets";

const parseAssetDoc = (doc: Record<string, unknown>): AssetRecord => ({
    id: String(doc["_id"]),
    objectKey: String(doc["objectKey"]),
    status: doc["status"] === "ready" ? "ready" : "pending",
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

export const mongoRepository = (db: MongoDatabaseLike): ContentRepository => {
    const placeholders = db.collection(PLACEHOLDER_COLLECTION);
    const assets = db.collection(ASSET_COLLECTION);
    let indexesReady: Promise<void> | undefined;

    const initializeIndexes = async (): Promise<void> => {
        try {
            await placeholders.createIndex(
                { pageId: 1, placeholderId: 1 },
                { unique: true }
            );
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
            const docs = await placeholders.find({}).toArray();
            const counts = new Map<string, number>();
            for (const doc of docs) {
                const { pageId } = doc;
                if (typeof pageId === "string") {
                    counts.set(pageId, (counts.get(pageId) ?? 0) + 1);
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

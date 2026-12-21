import type { Data } from "../placeholders";
import { cloneData } from "../placeholders";
import type { AssetRecord, ContentRepository, PageSummary } from "./types";

export const createMemoryRepository = (): ContentRepository => {
    const placeholders = new Map<string, Map<string, Data>>();
    const assets = new Map<string, AssetRecord>();

    return {
        listPages: async (): Promise<PageSummary[]> => {
            await Promise.resolve();
            return [...placeholders.entries()]
                .map(([pageId, page]) => ({
                    pageId,
                    placeholderCount: page.size,
                }))
                .toSorted((left, right) =>
                    left.pageId.localeCompare(right.pageId)
                );
        },
        listPlaceholders: async (pageId) => {
            await Promise.resolve();
            const page = placeholders.get(pageId);
            return page === undefined
                ? []
                : [...page.values()].map((item) => cloneData(item));
        },
        savePlaceholder: async (pageId, data) => {
            await Promise.resolve();
            let page = placeholders.get(pageId);
            if (page === undefined) {
                page = new Map<string, Data>();
                placeholders.set(pageId, page);
            }

            page.set(data.placeholder_id, cloneData(data));
        },
        deletePlaceholder: async (pageId, placeholderId) => {
            await Promise.resolve();
            const page = placeholders.get(pageId);
            if (page !== undefined) {
                page.delete(placeholderId);
                if (page.size === 0) {
                    placeholders.delete(pageId);
                }
            }
        },
        getAsset: async (id) => {
            await Promise.resolve();
            const asset = assets.get(id);
            return asset === undefined ? null : { ...asset };
        },
        saveAsset: async (asset) => {
            await Promise.resolve();
            assets.set(asset.id, { ...asset });
        },
        deleteAsset: async (id) => {
            await Promise.resolve();
            assets.delete(id);
        },
    };
};

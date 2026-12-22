import type { Data } from "../placeholders";
import { cloneData } from "../placeholders";
import type {
    AssetRecord,
    ContentRepository,
    PageSummary,
    PublishedPageSnapshot,
} from "./types";

export const createMemoryRepository = (): ContentRepository => {
    const placeholders = new Map<string, Map<string, Data>>();
    const assets = new Map<string, AssetRecord>();
    const published = new Map<string, PublishedPageSnapshot>();

    return {
        listPages: async (): Promise<PageSummary[]> => {
            await Promise.resolve();
            const pageIds = new Set<string>([
                ...placeholders.keys(),
                ...published.keys(),
            ]);
            return [...pageIds]
                .map((pageId) => ({
                    pageId,
                    placeholderCount: placeholders.get(pageId)?.size ?? 0,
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
        getPublishedPage: async (pageId) => {
            await Promise.resolve();
            const snapshot = published.get(pageId);
            return snapshot === undefined
                ? null
                : {
                      pageId: snapshot.pageId,
                      placeholders: snapshot.placeholders.map((item) =>
                          cloneData(item)
                      ),
                      revision: snapshot.revision,
                      publishedAt: snapshot.publishedAt,
                  };
        },
        publishPage: async (pageId) => {
            await Promise.resolve();
            const page = placeholders.get(pageId);
            const next: PublishedPageSnapshot = {
                pageId,
                placeholders:
                    page === undefined
                        ? []
                        : [...page.values()].map((item) => cloneData(item)),
                revision: (published.get(pageId)?.revision ?? 0) + 1,
                publishedAt: new Date().toISOString(),
            };
            published.set(pageId, next);
            return {
                ...next,
                placeholders: next.placeholders.map((item) => cloneData(item)),
            };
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

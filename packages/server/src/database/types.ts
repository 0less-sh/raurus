import type { AssetStatus } from "../constants";
import type { Data } from "../placeholders";

export type { AssetStatus } from "../constants";

export type Awaitable<T> = T | Promise<T>;

export interface AssetRecord {
    id: string;
    objectKey: string;
    status: AssetStatus;
    contentType: string;
    size: number | null;
    filename: string | null;
    pageId: string | null;
    placeholderId: string | null;
    url: string | null;
    createdAt: string;
    updatedAt: string;
}

export type AssetView = Omit<AssetRecord, "objectKey">;

export interface PageSummary {
    pageId: string;
    placeholderCount: number;
}

export interface PublishedPageSnapshot {
    pageId: string;
    placeholders: Data[];
    revision: number;
    publishedAt: string;
}

export interface PublishPageResult {
    pageId: string;
    placeholders: Data[];
    /** Zero when there is no Published page yet. */
    revision: number;
    /** Null when there is no Published page yet. */
    publishedAt: string | null;
    /** False when Draft equals Published (including both empty) and no revision was written. */
    published: boolean;
}

export interface ContentRepository {
    listPages: () => Awaitable<PageSummary[]>;
    listPlaceholders: (pageId: string) => Awaitable<Data[]>;
    savePlaceholder: (pageId: string, data: Data) => Awaitable<void>;
    deletePlaceholder: (
        pageId: string,
        placeholderId: string
    ) => Awaitable<void>;
    getPublishedPage: (
        pageId: string
    ) => Awaitable<PublishedPageSnapshot | null>;
    publishPage: (pageId: string) => Awaitable<PublishPageResult>;
    getAsset: (id: string) => Awaitable<AssetRecord | null>;
    saveAsset: (asset: AssetRecord) => Awaitable<void>;
    deleteAsset: (id: string) => Awaitable<void>;
}

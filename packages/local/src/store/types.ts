import type { Data } from "@raurus/core-ui";

export interface LocalPageSnapshot {
    pageId: string;
    draft: Data[];
    published: Data[];
}

export interface LocalAssetDetails {
    filename?: string;
}

export interface LocalAsset {
    id: string;
    blob: Blob;
    filename: string;
    contentType: string;
    size: number;
    createdAt: string;
}

export interface LocalPageStore {
    loadPage: (pageId: string) => Promise<LocalPageSnapshot>;
    saveDraft: (pageId: string, draft: readonly Data[]) => Promise<void>;
    publishPage: (pageId: string) => Promise<boolean>;
    clearPage: (pageId: string) => Promise<void>;
    createAsset: (
        blob: Blob,
        details?: LocalAssetDetails
    ) => Promise<LocalAsset>;
    getAsset: (assetId: string) => Promise<LocalAsset | null>;
    deleteAsset: (assetId: string) => Promise<void>;
    close: () => void;
}

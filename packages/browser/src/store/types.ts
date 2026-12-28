import type { Data } from "@raurus/core-ui";

export interface BrowserPageRecord {
    pageId: string;
    draft: Data[];
    published: Data[];
}

export interface BrowserAssetDetails {
    filename?: string;
}

export interface BrowserAsset {
    id: string;
    blob: Blob;
    filename: string;
    contentType: string;
    size: number;
    createdAt: string;
}

export interface BrowserPageStore {
    loadPage: (pageId: string) => Promise<BrowserPageRecord>;
    saveDraft: (pageId: string, draft: readonly Data[]) => Promise<void>;
    publishPage: (pageId: string) => Promise<boolean>;
    clearPage: (pageId: string) => Promise<void>;
    createAsset: (
        blob: Blob,
        details?: BrowserAssetDetails
    ) => Promise<BrowserAsset>;
    getAsset: (assetId: string) => Promise<BrowserAsset | null>;
    deleteAsset: (assetId: string) => Promise<void>;
    close: () => void;
}

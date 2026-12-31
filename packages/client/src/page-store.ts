import type { Data } from "@raurus/core/placeholders";

export interface PageStorePublished {
    placeholders: Data[];
    canEdit: boolean;
    /** Optional owner-side hint when the store can compute Draft status cheaply. */
    hasUnpublishedDraft?: boolean;
}

export interface PageStorePublishResult {
    /** False when Draft equals Published and no revision was written. */
    published: boolean;
    placeholders: Data[];
}

export interface PageStoreImageContext {
    placeholderId: string | null;
}

/**
 * Transport-independent, page-bound persistence seam for server-backed and
 * Browser editing clients. Framework bindings and the shared Page client use
 * this instead of duplicating HTTP or IndexedDB request logic.
 */
export interface PageStore {
    /** Loads the Published page and owner Edit capability for the current viewer. */
    loadPublished: () => Promise<PageStorePublished>;
    /** Reloads Published Placeholders without changing the viewer capability; defaults to `loadPublished`. */
    loadPublishedPlaceholders?: () => Promise<Data[]>;
    /** Loads Draft Placeholders for edit mode. */
    loadDraft: () => Promise<Data[]>;
    /** Writes one Placeholder to the Draft. */
    savePlaceholder: (data: Data) => Promise<void>;
    /** Publishes the Draft; no-op when Draft equals Published. */
    publish: () => Promise<PageStorePublishResult>;
    /** Uploads or stores an image and returns the stored or runtime display URL. */
    uploadImage: (
        file: File,
        context: PageStoreImageContext
    ) => Promise<string>;
    /** Revalidates the owner session; null when the adapter has no session endpoint. */
    checkSession: () => Promise<boolean | null>;
    /** Clears stored Page content when the store supports it. */
    clear?: () => Promise<void>;
}

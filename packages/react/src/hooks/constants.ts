export const DEFAULT_API_PATH = "/_raurus/api";
export const DEFAULT_ADMIN_PATH = "/_raurus";
export const DEFAULT_DEBOUNCE_MS = 700;

export const PAGE_LOAD_SOURCE_ENUM = {
    PUBLISHED: "published",
    DRAFT: "draft",
} as const;

export type PageLoadSource =
    (typeof PAGE_LOAD_SOURCE_ENUM)[keyof typeof PAGE_LOAD_SOURCE_ENUM];

export const PAGE_LOAD_SOURCES = [
    PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
    PAGE_LOAD_SOURCE_ENUM.DRAFT,
] as const satisfies readonly PageLoadSource[];

export const EMPTY_LOAD = {
    loading: true,
    error: null,
    initialPlaceholders: null,
    canEdit: false,
    source: PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
};

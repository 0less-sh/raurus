export const DEFAULT_API_PATH = "/_raurus/api";
export const DEFAULT_ADMIN_PATH = "/_raurus";
export const DEFAULT_DEBOUNCE_MS = 700;

export const EDITABLE_TEXT_TAGS = [
    "blockquote",
    "div",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "span",
] as const;
export type RaurusEditableTextTag = (typeof EDITABLE_TEXT_TAGS)[number];
export const DEFAULT_EDITABLE_TEXT_TAG =
    "p" as const satisfies RaurusEditableTextTag;

export const PAGE_LOAD_SOURCES = ["published", "draft"] as const;
export type PageLoadSource = (typeof PAGE_LOAD_SOURCES)[number];

export const EMPTY_LOAD = {
    loading: true,
    error: null,
    initialPlaceholders: null,
    canEdit: false,
    source: PAGE_LOAD_SOURCES[0],
};

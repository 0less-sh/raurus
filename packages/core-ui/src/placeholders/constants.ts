export const PLACEHOLDER_TYPE_ENUM = {
    TEXT: "text",
    IMAGE: "image",
    LINK: "link",
} as const;

export type PlaceholderType =
    (typeof PLACEHOLDER_TYPE_ENUM)[keyof typeof PLACEHOLDER_TYPE_ENUM];

export const PLACEHOLDER_TYPES = [
    PLACEHOLDER_TYPE_ENUM.TEXT,
    PLACEHOLDER_TYPE_ENUM.IMAGE,
    PLACEHOLDER_TYPE_ENUM.LINK,
] as const satisfies readonly PlaceholderType[];

export const PLACEHOLDER_TYPE_TEXT = PLACEHOLDER_TYPE_ENUM.TEXT;
export const PLACEHOLDER_TYPE_IMAGE = PLACEHOLDER_TYPE_ENUM.IMAGE;
export const PLACEHOLDER_TYPE_LINK = PLACEHOLDER_TYPE_ENUM.LINK;

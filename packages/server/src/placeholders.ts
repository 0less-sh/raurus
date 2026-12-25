import { type } from "arktype";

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

export const URL_SCHEME_PATTERN = /^(?<scheme>[a-zA-Z][a-zA-Z0-9+.-]*):/u;
export const ALLOWED_LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

export const Identifier = type("1 <= string <= 255");

const isSafeLinkUrl = (value: string): boolean => {
    if (value.length === 0) {
        return true;
    }
    const match = URL_SCHEME_PATTERN.exec(value);
    if (match === null) {
        return true;
    }
    const scheme = (match.groups?.["scheme"] ?? "").toLowerCase();
    return ALLOWED_LINK_SCHEMES.has(scheme);
};

const isSafeImageUrl = (value: string): boolean => {
    if (value.length === 0) {
        return true;
    }
    const match = URL_SCHEME_PATTERN.exec(value);
    if (match === null) {
        return true;
    }
    const scheme = (match.groups?.["scheme"] ?? "").toLowerCase();
    if (scheme === "http" || scheme === "https") {
        return true;
    }
    return scheme === "data" && /^data:image\/[a-z0-9.+-]+[,;]/iu.test(value);
};

export const isSafePlaceholderUrl = (
    kind: PlaceholderType,
    value: string
): boolean => {
    if (kind === PLACEHOLDER_TYPE_IMAGE) {
        return isSafeImageUrl(value);
    }
    if (kind === PLACEHOLDER_TYPE_LINK) {
        return isSafeLinkUrl(value);
    }
    return true;
};

export const TextContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: type.enumerated(PLACEHOLDER_TYPE_TEXT),
    content: "string",
});

export const ImageContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: type.enumerated(PLACEHOLDER_TYPE_IMAGE),
    url: "string",
    alt: 'string = ""',
});

export const LinkContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: type.enumerated(PLACEHOLDER_TYPE_LINK),
    link: "string",
    text: "string",
});

export const PlaceholderDataSchema =
    TextContentSchema.or(ImageContentSchema).or(LinkContentSchema);

export type TextContent = typeof TextContentSchema.infer;
export type ImageContent = typeof ImageContentSchema.infer;
export type LinkContent = typeof LinkContentSchema.infer;
export type PlaceholderData = typeof PlaceholderDataSchema.infer;
export type Data = PlaceholderData;

export const parseData = (value: unknown): Data | null => {
    const result = PlaceholderDataSchema(value);
    if (result instanceof type.errors) {
        return null;
    }
    if (
        result.type === PLACEHOLDER_TYPE_IMAGE &&
        !isSafePlaceholderUrl(PLACEHOLDER_TYPE_IMAGE, result.url)
    ) {
        return null;
    }
    if (
        result.type === PLACEHOLDER_TYPE_LINK &&
        !isSafePlaceholderUrl(PLACEHOLDER_TYPE_LINK, result.link)
    ) {
        return null;
    }

    return result;
};

export const cloneData = (data: Data): Data => {
    if (data.type === PLACEHOLDER_TYPE_TEXT) {
        return {
            placeholder_id: data.placeholder_id,
            type: PLACEHOLDER_TYPE_TEXT,
            content: data.content,
        };
    }

    if (data.type === PLACEHOLDER_TYPE_IMAGE) {
        return {
            placeholder_id: data.placeholder_id,
            type: PLACEHOLDER_TYPE_IMAGE,
            url: data.url,
            alt: data.alt,
        };
    }

    return {
        placeholder_id: data.placeholder_id,
        type: PLACEHOLDER_TYPE_LINK,
        link: data.link,
        text: data.text,
    };
};

export const samePlaceholderData = (left: Data, right: Data): boolean => {
    if (
        left.placeholder_id !== right.placeholder_id ||
        left.type !== right.type
    ) {
        return false;
    }
    if (
        left.type === PLACEHOLDER_TYPE_TEXT &&
        right.type === PLACEHOLDER_TYPE_TEXT
    ) {
        return left.content === right.content;
    }
    if (
        left.type === PLACEHOLDER_TYPE_IMAGE &&
        right.type === PLACEHOLDER_TYPE_IMAGE
    ) {
        return left.url === right.url && left.alt === right.alt;
    }
    if (
        left.type === PLACEHOLDER_TYPE_LINK &&
        right.type === PLACEHOLDER_TYPE_LINK
    ) {
        return left.link === right.link && left.text === right.text;
    }
    return false;
};

export const placeholdersEqual = (
    left: readonly Data[],
    right: readonly Data[]
): boolean => {
    if (left.length !== right.length) {
        return false;
    }
    const rightById = new Map(right.map((item) => [item.placeholder_id, item]));
    return left.every((item) => {
        const other = rightById.get(item.placeholder_id);
        return other !== undefined && samePlaceholderData(item, other);
    });
};

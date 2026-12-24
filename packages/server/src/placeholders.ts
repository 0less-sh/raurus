import { type } from "arktype";

export const Identifier = type("1 <= string <= 255");

const URL_SCHEME = /^(?<scheme>[a-zA-Z][a-zA-Z0-9+.-]*):/u;

const ALLOWED_LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

const isSafeLinkUrl = (value: string): boolean => {
    if (value.length === 0) {
        return true;
    }
    const match = URL_SCHEME.exec(value);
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
    const match = URL_SCHEME.exec(value);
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
    kind: "text" | "image" | "link",
    value: string
): boolean => {
    if (kind === "image") {
        return isSafeImageUrl(value);
    }
    if (kind === "link") {
        return isSafeLinkUrl(value);
    }
    return true;
};

export const TextContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: "'text'",
    content: "string",
});

export const ImageContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: "'image'",
    url: "string",
    alt: 'string = ""',
});

export const LinkContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: "'link'",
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
    if (result.type === "image" && !isSafePlaceholderUrl("image", result.url)) {
        return null;
    }
    if (result.type === "link" && !isSafePlaceholderUrl("link", result.link)) {
        return null;
    }

    return result;
};

export const cloneData = (data: Data): Data => {
    if (data.type === "text") {
        return {
            placeholder_id: data.placeholder_id,
            type: "text",
            content: data.content,
        };
    }

    if (data.type === "image") {
        return {
            placeholder_id: data.placeholder_id,
            type: "image",
            url: data.url,
            alt: data.alt,
        };
    }

    return {
        placeholder_id: data.placeholder_id,
        type: "link",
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
    if (left.type === "text" && right.type === "text") {
        return left.content === right.content;
    }
    if (left.type === "image" && right.type === "image") {
        return left.url === right.url && left.alt === right.alt;
    }
    if (left.type === "link" && right.type === "link") {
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

import { isString } from "../../type-guards";
import { PLACEHOLDER_TYPE_ENUM } from "./constants";
import type { PlaceholderType } from "./constants";
import type { Data } from "./types";

export interface PlaceholderPayload {
    placeholder_id?: PlaceholderInput;
    type?: PlaceholderInput;
    content?: PlaceholderInput;
    url?: PlaceholderInput;
    alt?: PlaceholderInput;
    link?: PlaceholderInput;
    text?: PlaceholderInput;
}

export type PlaceholderInput =
    | string
    | number
    | boolean
    | null
    | undefined
    | readonly PlaceholderInput[]
    | PlaceholderPayload;

export const PLACEHOLDER_ID_MAX_LENGTH = 255;

export const PLACEHOLDER_URL_SCHEME_PATTERN =
    /^(?<scheme>[a-zA-Z][a-zA-Z0-9+.-]*):/u;

export const PLACEHOLDER_ALLOWED_LINK_SCHEMES = new Set([
    "http",
    "https",
    "mailto",
    "tel",
]);

export const PLACEHOLDER_IMAGE_DATA_URL_PATTERN =
    /^data:image\/[a-z0-9.+-]+[,;]/iu;

export const readPlaceholderUrlScheme = (value: string) => {
    const match = PLACEHOLDER_URL_SCHEME_PATTERN.exec(value);

    return match?.groups?.["scheme"]?.toLowerCase() ?? null;
};

const isSafeLinkUrl = (value: string) => {
    if (value.length === 0) {
        return true;
    }

    const scheme = readPlaceholderUrlScheme(value);

    return scheme === null || PLACEHOLDER_ALLOWED_LINK_SCHEMES.has(scheme);
};

const isSafeImageUrl = (value: string) => {
    if (value.length === 0) {
        return true;
    }

    const scheme = readPlaceholderUrlScheme(value);

    if (scheme === null || scheme === "http" || scheme === "https") {
        return true;
    }

    return scheme === "data" && PLACEHOLDER_IMAGE_DATA_URL_PATTERN.test(value);
};

export const isSafePlaceholderUrl = (kind: PlaceholderType, value: string) => {
    if (kind === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return isSafeImageUrl(value);
    }

    if (kind === PLACEHOLDER_TYPE_ENUM.LINK) {
        return isSafeLinkUrl(value);
    }

    return true;
};

const isPlaceholderPayload = (
    value: PlaceholderInput
): value is PlaceholderPayload =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Parses a stored or client Placeholder payload shape without validating URL
 * schemes. Returns null for malformed shapes, empty ids, or ids over 255 chars.
 */
export const parsePlaceholderData = (value: PlaceholderInput) => {
    if (!isPlaceholderPayload(value)) {
        return null;
    }

    const { placeholder_id: id } = value;

    if (
        !isString(id) ||
        id.length === 0 ||
        id.length > PLACEHOLDER_ID_MAX_LENGTH
    ) {
        return null;
    }

    const { type } = value;

    if (type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        const { content } = value;

        return isString(content)
            ? ({
                  placeholder_id: id,
                  type: PLACEHOLDER_TYPE_ENUM.TEXT,
                  content,
              } satisfies Data)
            : null;
    }

    if (type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        const { url } = value;
        const { alt } = value;

        if (!isString(url)) {
            return null;
        }

        if (alt !== undefined && alt !== null && !isString(alt)) {
            return null;
        }

        return {
            placeholder_id: id,
            type: PLACEHOLDER_TYPE_ENUM.IMAGE,
            url,
            alt: isString(alt) ? alt : "",
        } satisfies Data;
    }

    if (type === PLACEHOLDER_TYPE_ENUM.LINK) {
        const { link } = value;
        const { text } = value;

        return isString(link) && isString(text)
            ? ({
                  placeholder_id: id,
                  type: PLACEHOLDER_TYPE_ENUM.LINK,
                  link,
                  text,
              } satisfies Data)
            : null;
    }

    return null;
};

export const clonePlaceholderData = (data: Data) => {
    if (data.type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return {
            placeholder_id: data.placeholder_id,
            type: PLACEHOLDER_TYPE_ENUM.TEXT,
            content: data.content,
        } satisfies Data;
    }

    if (data.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return {
            placeholder_id: data.placeholder_id,
            type: PLACEHOLDER_TYPE_ENUM.IMAGE,
            url: data.url,
            alt: data.alt,
        } satisfies Data;
    }

    return {
        placeholder_id: data.placeholder_id,
        type: PLACEHOLDER_TYPE_ENUM.LINK,
        link: data.link,
        text: data.text,
    } satisfies Data;
};

export const samePlaceholderData = (left: Data | undefined, right: Data) => {
    if (
        !left ||
        left.placeholder_id !== right.placeholder_id ||
        left.type !== right.type
    ) {
        return false;
    }

    if (
        left.type === PLACEHOLDER_TYPE_ENUM.TEXT &&
        right.type === PLACEHOLDER_TYPE_ENUM.TEXT
    ) {
        return left.content === right.content;
    }

    if (
        left.type === PLACEHOLDER_TYPE_ENUM.IMAGE &&
        right.type === PLACEHOLDER_TYPE_ENUM.IMAGE
    ) {
        return left.url === right.url && left.alt === right.alt;
    }

    if (
        left.type === PLACEHOLDER_TYPE_ENUM.LINK &&
        right.type === PLACEHOLDER_TYPE_ENUM.LINK
    ) {
        return left.link === right.link && left.text === right.text;
    }

    return false;
};

export const placeholderMapsEqual = (
    left: ReadonlyMap<string, Data>,
    right: ReadonlyMap<string, Data>
) => {
    if (left.size !== right.size) {
        return false;
    }

    for (const [id, data] of left) {
        const other = right.get(id);

        if (other === undefined || !samePlaceholderData(data, other)) {
            return false;
        }
    }

    return true;
};

export const toPlaceholderMap = (placeholders: readonly Data[]) =>
    new Map(
        placeholders.map((placeholder) => [
            placeholder.placeholder_id,
            placeholder,
        ])
    );

export const placeholderListsEqual = (
    left: readonly Data[],
    right: readonly Data[]
) => {
    if (left.length !== right.length) {
        return false;
    }

    const rightById = toPlaceholderMap(right);

    return left.every((item) =>
        samePlaceholderData(rightById.get(item.placeholder_id), item)
    );
};

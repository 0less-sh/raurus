import { PLACEHOLDER_TYPE_ENUM } from "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";

import {
    LOCAL_ASSET_URL_PREFIX,
    parseLocalAssetUrl,
} from "@/assets/local-asset-url";

const URL_SCHEME_PATTERN = /^(?<scheme>[a-zA-Z][a-zA-Z0-9+.-]*):/u;
const IMAGE_DATA_URL_PATTERN = /^data:image\/[a-z0-9.+-]+[,;]/iu;
const ALLOWED_LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const readScheme = (value: string): string | null => {
    const match = URL_SCHEME_PATTERN.exec(value);

    return match?.groups?.["scheme"]?.toLowerCase() ?? null;
};

const imageUrlError = (
    url: string,
    allowLocalAsset: boolean
): string | null => {
    if (url.length === 0) {
        return null;
    }

    if (allowLocalAsset && url.startsWith(LOCAL_ASSET_URL_PREFIX)) {
        return parseLocalAssetUrl(url) === null
            ? "Image URL uses an invalid local asset reference."
            : null;
    }

    const scheme = readScheme(url);

    if (scheme === null) {
        return null;
    }

    if (scheme === "http" || scheme === "https") {
        return null;
    }

    if (scheme === "data" && IMAGE_DATA_URL_PATTERN.test(url)) {
        return null;
    }

    if (scheme === "blob") {
        return "Image URL uses a temporary blob: URL. Use the Provider's resolveImage to import local images.";
    }

    return `Image URL scheme "${scheme}" is not supported. Use a relative URL, http(s), data:image, or a local image upload.`;
};

const linkUrlError = (url: string): string | null => {
    if (url.length === 0) {
        return null;
    }

    const scheme = readScheme(url);

    if (scheme === null || ALLOWED_LINK_SCHEMES.has(scheme)) {
        return null;
    }

    return `Link URL scheme "${scheme}" is not supported. Use a relative URL, http(s), mailto, or tel.`;
};

export const validatePlaceholderUrls = (
    data: Data,
    options: { allowLocalAsset?: boolean } = {}
): string | null => {
    if (data.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return imageUrlError(data.url, options.allowLocalAsset === true);
    }

    if (data.type === PLACEHOLDER_TYPE_ENUM.LINK) {
        return linkUrlError(data.link);
    }

    return null;
};

export const parsePlaceholderShape = (value: unknown): Data | null => {
    if (!isRecord(value)) {
        return null;
    }

    const id = value["placeholder_id"];

    if (typeof id !== "string" || id.length === 0 || id.length > 255) {
        return null;
    }

    if (value["type"] === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return typeof value["content"] === "string"
            ? {
                  placeholder_id: id,
                  type: PLACEHOLDER_TYPE_ENUM.TEXT,
                  content: value["content"],
              }
            : null;
    }

    if (value["type"] === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        const alt = value["alt"] ?? "";

        return typeof value["url"] === "string" && typeof alt === "string"
            ? {
                  placeholder_id: id,
                  type: PLACEHOLDER_TYPE_ENUM.IMAGE,
                  url: value["url"],
                  alt,
              }
            : null;
    }

    if (value["type"] === PLACEHOLDER_TYPE_ENUM.LINK) {
        return typeof value["link"] === "string" &&
            typeof value["text"] === "string"
            ? {
                  placeholder_id: id,
                  type: PLACEHOLDER_TYPE_ENUM.LINK,
                  link: value["link"],
                  text: value["text"],
              }
            : null;
    }

    return null;
};

export const parseStoredPlaceholder = (
    value: unknown
): { data: Data } | { error: string } => {
    const data = parsePlaceholderShape(value);

    if (data === null) {
        return { error: "A stored Placeholder is not valid." };
    }

    const error = validatePlaceholderUrls(data, { allowLocalAsset: true });

    return error === null ? { data } : { error };
};

export const samePlaceholderData = (
    left: Data | undefined,
    right: Data
): boolean => {
    if (
        left === undefined ||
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
): boolean => {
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

export const placeholderListsEqual = (
    left: readonly Data[],
    right: readonly Data[]
): boolean => {
    if (left.length !== right.length) {
        return false;
    }

    const rightById = toPlaceholderMap(right);

    return left.every((item) =>
        samePlaceholderData(rightById.get(item.placeholder_id), item)
    );
};

export const toPlaceholderMap = (
    placeholders: readonly Data[]
): Map<string, Data> =>
    new Map(
        placeholders.map((placeholder) => [
            placeholder.placeholder_id,
            placeholder,
        ])
    );

export const clonePlaceholderData = (data: Data): Data => {
    if (data.type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return {
            placeholder_id: data.placeholder_id,
            type: PLACEHOLDER_TYPE_ENUM.TEXT,
            content: data.content,
        };
    }

    if (data.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return {
            placeholder_id: data.placeholder_id,
            type: PLACEHOLDER_TYPE_ENUM.IMAGE,
            url: data.url,
            alt: data.alt,
        };
    }

    return {
        placeholder_id: data.placeholder_id,
        type: PLACEHOLDER_TYPE_ENUM.LINK,
        link: data.link,
        text: data.text,
    };
};

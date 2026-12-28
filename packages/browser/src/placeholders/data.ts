import { PLACEHOLDER_TYPE_ENUM } from "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";

import {
    BROWSER_ASSET_URL_PREFIX,
    parseBrowserAssetUrl,
} from "@/assets/browser-asset-url";

const URL_SCHEME_PATTERN = /^(?<scheme>[a-zA-Z][a-zA-Z0-9+.-]*):/u;
const IMAGE_DATA_URL_PATTERN = /^data:image\/[a-z0-9.+-]+[,;]/iu;
const ALLOWED_LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

interface PlaceholderPayload {
    placeholder_id?: PlaceholderInput;
    type?: PlaceholderInput;
    content?: PlaceholderInput;
    url?: PlaceholderInput;
    alt?: PlaceholderInput;
    link?: PlaceholderInput;
    text?: PlaceholderInput;
}

export type PlaceholderInput =
    | PlaceholderPayload
    | string
    | number
    | boolean
    | null
    | undefined
    | readonly PlaceholderInput[];

const isString = (value: PlaceholderInput): value is string =>
    typeof value === "string";

const isPlaceholderPayload = (
    value: PlaceholderInput
): value is PlaceholderPayload => typeof value === "object" && value !== null;

export const isPlaceholderInput = (value: unknown): value is PlaceholderInput =>
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "object";

const readScheme = (value: string) => {
    const match = URL_SCHEME_PATTERN.exec(value);

    return match?.groups?.["scheme"]?.toLowerCase() ?? null;
};

const imageUrlError = (url: string, allowBrowserAsset: boolean) => {
    if (url.length === 0) {
        return null;
    }

    if (allowBrowserAsset && url.startsWith(BROWSER_ASSET_URL_PREFIX)) {
        return parseBrowserAssetUrl(url) === null
            ? "Image URL uses an invalid browser asset reference."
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
        return "Image URL uses a temporary blob: URL. Use the Provider's resolveImage to import browser assets.";
    }

    return `Image URL scheme "${scheme}" is not supported. Use a relative URL, http(s), data:image, or a browser asset reference.`;
};

const linkUrlError = (url: string) => {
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
    options: { allowBrowserAsset?: boolean } = {}
) => {
    if (data.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return imageUrlError(data.url, options.allowBrowserAsset === true);
    }

    if (data.type === PLACEHOLDER_TYPE_ENUM.LINK) {
        return linkUrlError(data.link);
    }

    return null;
};

export const parsePlaceholderPayload = (value: PlaceholderInput) => {
    if (!isPlaceholderPayload(value)) {
        return null;
    }

    const id = value.placeholder_id;

    if (!isString(id) || id.length === 0 || id.length > 255) {
        return null;
    }

    if (value.type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        const { content } = value;

        return isString(content)
            ? ({
                  placeholder_id: id,
                  type: PLACEHOLDER_TYPE_ENUM.TEXT,
                  content,
              } satisfies Data)
            : null;
    }

    if (value.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        const alt = value.alt ?? "";
        const { url } = value;

        return isString(url) && isString(alt)
            ? ({
                  placeholder_id: id,
                  type: PLACEHOLDER_TYPE_ENUM.IMAGE,
                  url,
                  alt,
              } satisfies Data)
            : null;
    }

    if (value.type === PLACEHOLDER_TYPE_ENUM.LINK) {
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

export const parseStoredPlaceholder = (value: PlaceholderInput) => {
    const data = parsePlaceholderPayload(value);

    if (data === null) {
        return { error: "A stored Placeholder is not valid." };
    }

    const error = validatePlaceholderUrls(data, { allowBrowserAsset: true });

    return error === null ? { data } : { error };
};

export const samePlaceholderData = (left: Data | undefined, right: Data) => {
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

export const toPlaceholderMap = (placeholders: readonly Data[]) =>
    new Map(
        placeholders.map((placeholder) => [
            placeholder.placeholder_id,
            placeholder,
        ])
    );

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

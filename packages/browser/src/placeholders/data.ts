import {
    PLACEHOLDER_ALLOWED_LINK_SCHEMES,
    PLACEHOLDER_IMAGE_DATA_URL_PATTERN,
    PLACEHOLDER_TYPE_ENUM,
    parsePlaceholderData as parseCorePlaceholderData,
    readPlaceholderUrlScheme,
} from "@raurus/core/placeholders";
import type { Data, PlaceholderInput } from "@raurus/core/placeholders";

import {
    BROWSER_ASSET_URL_PREFIX,
    parseBrowserAssetUrl,
} from "@/assets/browser-asset-url";

export {
    clonePlaceholderData,
    placeholderListsEqual,
    placeholderMapsEqual,
    samePlaceholderData,
    toPlaceholderMap,
} from "@raurus/core/placeholders";

export type { PlaceholderInput } from "@raurus/core/placeholders";

export const isPlaceholderInput = (value: unknown): value is PlaceholderInput =>
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "object";

const imageUrlError = (url: string, allowBrowserAsset: boolean) => {
    if (url.length === 0) {
        return null;
    }

    if (allowBrowserAsset && url.startsWith(BROWSER_ASSET_URL_PREFIX)) {
        return parseBrowserAssetUrl(url) === null
            ? "Image URL uses an invalid browser asset reference."
            : null;
    }

    const scheme = readPlaceholderUrlScheme(url);

    if (scheme === null) {
        return null;
    }

    if (scheme === "http" || scheme === "https") {
        return null;
    }

    if (scheme === "data" && PLACEHOLDER_IMAGE_DATA_URL_PATTERN.test(url)) {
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

    const scheme = readPlaceholderUrlScheme(url);

    if (scheme === null || PLACEHOLDER_ALLOWED_LINK_SCHEMES.has(scheme)) {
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

export const parsePlaceholderPayload = (value: PlaceholderInput) =>
    parseCorePlaceholderData(value);

export const parseStoredPlaceholder = (value: PlaceholderInput) => {
    const data = parsePlaceholderPayload(value);

    if (data === null) {
        return { error: "A stored Placeholder is not valid." };
    }

    const error = validatePlaceholderUrls(data, { allowBrowserAsset: true });

    return error === null ? { data } : { error };
};

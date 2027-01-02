export {
    applyPlaceholderAttributes,
    clonePlaceholderData,
    placeholderListsEqual,
    placeholderMapsEqual,
    resolvePlaceholderRender,
    samePlaceholderData,
    toPlaceholderMap,
} from "./data";

export {
    isSafePlaceholderUrl,
    parsePlaceholderData,
    PLACEHOLDER_ALLOWED_LINK_SCHEMES,
    PLACEHOLDER_ID_MAX_LENGTH,
    PLACEHOLDER_IMAGE_DATA_URL_PATTERN,
    PLACEHOLDER_URL_SCHEME_PATTERN,
    readPlaceholderUrlScheme,
} from "./shared";

export type { PlaceholderRender } from "./data";

export type { PlaceholderInput, PlaceholderPayload } from "./shared";

export type * from "./types";

export {
    PLACEHOLDER_TYPE_ENUM,
    PLACEHOLDER_TYPES,
} from "./ui/placeholders/constants";

export type { PlaceholderType } from "./ui/placeholders/constants";

export {
    clonePlaceholderData,
    isSafePlaceholderUrl,
    parsePlaceholderData,
    PLACEHOLDER_ALLOWED_LINK_SCHEMES,
    PLACEHOLDER_ID_MAX_LENGTH,
    PLACEHOLDER_IMAGE_DATA_URL_PATTERN,
    PLACEHOLDER_URL_SCHEME_PATTERN,
    placeholderListsEqual,
    placeholderMapsEqual,
    readPlaceholderUrlScheme,
    samePlaceholderData,
    toPlaceholderMap,
} from "./ui/placeholders/shared";

export type {
    PlaceholderInput,
    PlaceholderPayload,
} from "./ui/placeholders/shared";

export type {
    Data,
    ImageContent,
    LinkContent,
    TextContent,
} from "./ui/placeholders/types";

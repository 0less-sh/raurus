import {
    PLACEHOLDER_TYPE_ENUM,
    isSafePlaceholderUrl,
} from "@raurus/core/placeholders";
import { type } from "arktype";

export {
    PLACEHOLDER_ALLOWED_LINK_SCHEMES as ALLOWED_LINK_SCHEMES,
    PLACEHOLDER_TYPE_ENUM,
    PLACEHOLDER_TYPES,
    PLACEHOLDER_URL_SCHEME_PATTERN as URL_SCHEME_PATTERN,
    clonePlaceholderData as cloneData,
    isSafePlaceholderUrl,
    parsePlaceholderData,
    placeholderListsEqual as placeholdersEqual,
    samePlaceholderData,
} from "@raurus/core/placeholders";

export type { Data, PlaceholderType } from "@raurus/core/placeholders";

/** Keep this literal static for @ark/aot precompilation; it matches `PLACEHOLDER_ID_MAX_LENGTH`. */
export const Identifier = type("1 <= string <= 255");

/** Literal discriminants keep these schemas readable by @ark/aot precompilation. */
export const TextContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: type.enumerated("text"),
    content: "string",
});

export const ImageContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: type.enumerated("image"),
    url: "string",
    alt: 'string = ""',
});

export const LinkContentSchema = type({
    "+": "delete",
    placeholder_id: Identifier,
    type: type.enumerated("link"),
    link: "string",
    text: "string",
});

export const PlaceholderDataSchema =
    TextContentSchema.or(ImageContentSchema).or(LinkContentSchema);

export type TextContent = typeof TextContentSchema.infer;

export type ImageContent = typeof ImageContentSchema.infer;

export type LinkContent = typeof LinkContentSchema.infer;

export type PlaceholderData = typeof PlaceholderDataSchema.infer;

export const parseData = (
    value: Parameters<typeof PlaceholderDataSchema>[0]
) => {
    const result = PlaceholderDataSchema(value);

    if (result instanceof type.errors) {
        return null;
    }

    if (
        result.type === PLACEHOLDER_TYPE_ENUM.IMAGE &&
        !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.IMAGE, result.url)
    ) {
        return null;
    }

    if (
        result.type === PLACEHOLDER_TYPE_ENUM.LINK &&
        !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.LINK, result.link)
    ) {
        return null;
    }

    return result;
};

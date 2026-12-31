import {
    PLACEHOLDER_ID_MAX_LENGTH,
    PLACEHOLDER_TYPE_ENUM,
    isSafePlaceholderUrl,
} from "@raurus/core/placeholders";
import * as v from "valibot";

import { withJsonSchema } from "../schema-json";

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

export type {
    Data,
    PlaceholderInput,
    PlaceholderType,
} from "@raurus/core/placeholders";

export const Identifier = v.pipe(
    v.string(),
    v.minLength(1),
    v.maxLength(PLACEHOLDER_ID_MAX_LENGTH)
);

export const TextContentSchema = v.object({
    placeholder_id: Identifier,
    type: v.literal(PLACEHOLDER_TYPE_ENUM.TEXT),
    content: v.string(),
});

export const ImageContentSchema = v.object({
    placeholder_id: Identifier,
    type: v.literal(PLACEHOLDER_TYPE_ENUM.IMAGE),
    url: v.string(),
    alt: v.optional(v.string(), ""),
});

export const LinkContentSchema = v.object({
    placeholder_id: Identifier,
    type: v.literal(PLACEHOLDER_TYPE_ENUM.LINK),
    link: v.string(),
    text: v.string(),
});

export const PlaceholderDataSchema = withJsonSchema(
    v.variant("type", [
        TextContentSchema,
        ImageContentSchema,
        LinkContentSchema,
    ])
);

export type TextContent = v.InferOutput<typeof TextContentSchema>;

export type ImageContent = v.InferOutput<typeof ImageContentSchema>;

export type LinkContent = v.InferOutput<typeof LinkContentSchema>;

export type PlaceholderData = v.InferOutput<typeof PlaceholderDataSchema>;

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Boundary parser validates untrusted stored and request payloads.
export const parseData = (value: unknown) => {
    const result = v.safeParse(PlaceholderDataSchema, value);

    if (!result.success) {
        return null;
    }

    const parsed = result.output;

    if (
        parsed.type === PLACEHOLDER_TYPE_ENUM.IMAGE &&
        !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.IMAGE, parsed.url)
    ) {
        return null;
    }

    if (
        parsed.type === PLACEHOLDER_TYPE_ENUM.LINK &&
        !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.LINK, parsed.link)
    ) {
        return null;
    }

    return parsed;
};

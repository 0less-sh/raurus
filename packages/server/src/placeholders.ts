import { type } from "arktype";

export const Identifier = type("1 <= string <= 255");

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
        };
    }

    return {
        placeholder_id: data.placeholder_id,
        type: "link",
        link: data.link,
        text: data.text,
    };
};

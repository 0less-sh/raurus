import type { PLACEHOLDER_TYPE_ENUM } from "./constants";

export interface TextContent {
    type: (typeof PLACEHOLDER_TYPE_ENUM)["TEXT"];
    content: string;
}

export interface ImageContent {
    type: (typeof PLACEHOLDER_TYPE_ENUM)["IMAGE"];
    url: string;
    alt: string;
}

export interface LinkContent {
    type: (typeof PLACEHOLDER_TYPE_ENUM)["LINK"];
    link: string;
    text: string;
}

export type Data = { placeholder_id: string } & (
    | TextContent
    | ImageContent
    | LinkContent
);

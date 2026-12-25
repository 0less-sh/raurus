import type { PLACEHOLDER_TYPES } from "../constants";

export interface TextContent {
    type: (typeof PLACEHOLDER_TYPES)[0];
    content: string;
}

export interface ImageContent {
    type: (typeof PLACEHOLDER_TYPES)[1];
    url: string;
    alt: string;
}

export interface LinkContent {
    type: (typeof PLACEHOLDER_TYPES)[2];
    link: string;
    text: string;
}

export type Data = { placeholder_id: string } & (
    | TextContent
    | ImageContent
    | LinkContent
);

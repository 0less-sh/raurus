import type { JsonSchema } from "@orpc/openapi";
import { type } from "arktype";

import { ASSET_STATUSES } from "./database/constants";
import { Identifier, PlaceholderDataSchema } from "./placeholders";
import { UPLOAD_METHOD_ENUM } from "./storage/constants";

export const AssetViewSchema = type({
    id: "string",
    status: type.enumerated(...ASSET_STATUSES),
    contentType: "string",
    size: "number | null",
    filename: "string | null",
    pageId: "string | null",
    placeholderId: "string | null",
    url: "string | null",
    createdAt: "string",
    updatedAt: "string",
});

export const UploadTargetSchema = type({
    method: type.enumerated(UPLOAD_METHOD_ENUM.PUT),
    url: "string",
    headers: "Record<string, string>",
    expiresAt: "string",
});

export const PageParams = type({
    pageId: Identifier,
});

export const PlaceholderParams = type({
    pageId: Identifier,
    placeholderId: Identifier,
});

export const AssetParams = type({
    assetId: Identifier,
});

export const GetPageInput = type({
    params: PageParams,
});

export const GetDraftPageInput = type({
    params: PageParams,
});

export const PublishPageInput = type({
    params: PageParams,
});

export const SavePlaceholderInput = type({
    params: PlaceholderParams,
    body: PlaceholderDataSchema,
});

export const DeletePlaceholderInput = type({
    params: PlaceholderParams,
});

export const CompleteAssetInput = type({
    params: AssetParams,
});

export const GetAssetInput = type({
    params: AssetParams,
});

export const DeleteAssetInput = type({
    params: AssetParams,
});

export const CreateAssetBody = type({
    "+": "delete",
    filename: type("1 <= string <= 255").matching(/\S/u),
    contentType: "string > 0",
    "size?": type("number.integer >= 0").or("null"),
    "pageId?": Identifier.or("null"),
    "placeholderId?": Identifier.or("null"),
});

export const CreateAssetInput = type({
    body: CreateAssetBody,
});

const StreamBody = type.instanceOf(ReadableStream).configure({
    jsonSchema: { type: "string", format: "binary" },
});

const AssetHeaders = type({
    "content-type": "string",
    "cache-control": "string",
    "x-content-type-options": "string",
    "content-length?": "string",
    "etag?": "string",
});

export const GetPageOutput = type({
    status: "200",
    body: type({
        pageId: "string",
        placeholders: PlaceholderDataSchema.array(),
    }),
});

export const SavePlaceholderOutput = type({
    status: "200",
    body: PlaceholderDataSchema,
});

export const PublishPageOutput = type({
    status: "200",
    body: type({
        pageId: "string",
        placeholders: PlaceholderDataSchema.array(),
        revision: "number",
        publishedAt: "string | null",
        published: "boolean",
    }),
});

export const DeletePlaceholderOutput = type({
    status: "204",
});

export const CreateAssetOutput = type({
    status: "201",
    body: type({
        asset: AssetViewSchema,
        upload: UploadTargetSchema,
    }),
});

export const CompleteAssetOutput = type({
    status: "200",
    body: type({
        asset: AssetViewSchema,
    }),
});

export const GetAssetOutput = type({
    status: "200",
    headers: AssetHeaders,
    body: StreamBody,
}).or(
    type({
        status: "302",
        headers: type({
            location: "string",
        }),
    })
);

export const DeleteAssetOutput = type({
    status: "204",
});

export const errorResponseBodyJsonSchema = {
    type: "object",
    properties: {
        error: {
            type: "object",
            properties: {
                code: { type: "string" },
                message: { type: "string" },
                issues: {
                    type: "array",
                    description:
                        "Input validation issues, present on validation errors.",
                    items: {
                        type: "object",
                        properties: {
                            message: { type: "string" },
                            path: {
                                type: "array",
                                items: {},
                            },
                        },
                        required: ["message"],
                    },
                },
            },
            required: ["code", "message"],
        },
    },
    required: ["error"],
} satisfies JsonSchema;

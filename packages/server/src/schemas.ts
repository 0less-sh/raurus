import type { JsonSchema } from "@orpc/openapi";
import type {
    JsonSchema as ValibotJsonSchema,
    OverrideSchemaContext,
} from "@valibot/to-json-schema";
import * as v from "valibot";

import { ASSET_STATUSES } from "./database/constants";
import { Identifier, PlaceholderDataSchema } from "./placeholders";
import { withJsonSchema } from "./schema-json";
import { UPLOAD_METHOD_ENUM } from "./storage/constants";

export const AssetViewSchema = v.object({
    id: v.string(),
    status: v.picklist(ASSET_STATUSES),
    contentType: v.string(),
    size: v.nullable(v.number()),
    filename: v.nullable(v.string()),
    pageId: v.nullable(v.string()),
    placeholderId: v.nullable(v.string()),
    url: v.nullable(v.string()),
    createdAt: v.string(),
    updatedAt: v.string(),
});

export const UploadTargetSchema = v.object({
    method: v.literal(UPLOAD_METHOD_ENUM.PUT),
    url: v.string(),
    headers: v.record(v.string(), v.string()),
    expiresAt: v.string(),
});

export const PageParams = v.object({
    pageId: Identifier,
});

export const PlaceholderParams = v.object({
    pageId: Identifier,
    placeholderId: Identifier,
});

export const AssetParams = v.object({
    assetId: Identifier,
});

export const GetPageInput = withJsonSchema(
    v.object({
        params: PageParams,
    })
);

export const GetDraftPageInput = withJsonSchema(
    v.object({
        params: PageParams,
    })
);

export const PublishPageInput = withJsonSchema(
    v.object({
        params: PageParams,
    })
);

export const SavePlaceholderInput = withJsonSchema(
    v.object({
        params: PlaceholderParams,
        body: PlaceholderDataSchema,
    })
);

export const DeletePlaceholderInput = withJsonSchema(
    v.object({
        params: PlaceholderParams,
    })
);

export const CompleteAssetInput = withJsonSchema(
    v.object({
        params: AssetParams,
    })
);

export const GetAssetInput = withJsonSchema(
    v.object({
        params: AssetParams,
    })
);

export const DeleteAssetInput = withJsonSchema(
    v.object({
        params: AssetParams,
    })
);

export const CreateAssetBody = v.object({
    filename: v.pipe(
        v.string(),
        v.minLength(1),
        v.maxLength(255),
        v.regex(/\S/u)
    ),
    contentType: v.pipe(v.string(), v.minLength(1)),
    size: v.optional(
        v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0)))
    ),
    pageId: v.optional(v.nullable(Identifier)),
    placeholderId: v.optional(v.nullable(Identifier)),
});

export const CreateAssetInput = withJsonSchema(
    v.object({
        body: CreateAssetBody,
    })
);

const StreamBody = v.custom<ReadableStream>(
    (value) => value instanceof ReadableStream
);

const StreamBodyJsonSchema = (context: OverrideSchemaContext) => {
    if (context.valibotSchema !== StreamBody) {
        return null;
    }

    const binary: ValibotJsonSchema = { type: "string", format: "binary" };

    return binary;
};

const AssetHeaders = v.object({
    "content-type": v.string(),
    "cache-control": v.string(),
    "x-content-type-options": v.string(),
    "content-length": v.optional(v.string()),
    etag: v.optional(v.string()),
});

export const GetPageOutput = withJsonSchema(
    v.object({
        status: v.literal(200),
        body: v.object({
            pageId: v.string(),
            placeholders: v.array(PlaceholderDataSchema),
        }),
    })
);

export const SavePlaceholderOutput = withJsonSchema(
    v.object({
        status: v.literal(200),
        body: PlaceholderDataSchema,
    })
);

export const PublishPageOutput = withJsonSchema(
    v.object({
        status: v.literal(200),
        body: v.object({
            pageId: v.string(),
            placeholders: v.array(PlaceholderDataSchema),
            revision: v.number(),
            publishedAt: v.nullable(v.string()),
            published: v.boolean(),
        }),
    })
);

export const DeletePlaceholderOutput = withJsonSchema(
    v.object({
        status: v.literal(204),
    })
);

export const CreateAssetOutput = withJsonSchema(
    v.object({
        status: v.literal(201),
        body: v.object({
            asset: AssetViewSchema,
            upload: UploadTargetSchema,
        }),
    })
);

export const CompleteAssetOutput = withJsonSchema(
    v.object({
        status: v.literal(200),
        body: v.object({
            asset: AssetViewSchema,
        }),
    })
);

export const GetAssetOutput = withJsonSchema(
    v.union([
        v.object({
            status: v.literal(200),
            headers: AssetHeaders,
            body: StreamBody,
        }),
        v.object({
            status: v.literal(302),
            headers: v.object({
                location: v.string(),
            }),
        }),
    ]),
    StreamBodyJsonSchema
);

export const DeleteAssetOutput = withJsonSchema(
    v.object({
        status: v.literal(204),
    })
);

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

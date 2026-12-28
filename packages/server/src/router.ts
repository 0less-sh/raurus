import { openapi } from "@orpc/openapi";
import type { AnyORPCError, AnyRouter } from "@orpc/server";
import { ORPCError, os } from "@orpc/server";

import { ASSET_STATUS_ENUM } from "./database/constants";
import type {
    AssetRecord,
    AssetView,
    ContentRepository,
} from "./database/types";
import type { Data } from "./placeholders";
import {
    PLACEHOLDER_TYPE_ENUM,
    cloneData,
    isSafePlaceholderUrl,
    placeholdersEqual,
} from "./placeholders";
import {
    CompleteAssetInput,
    CompleteAssetOutput,
    CreateAssetInput,
    CreateAssetOutput,
    DeleteAssetInput,
    DeleteAssetOutput,
    DeletePlaceholderInput,
    DeletePlaceholderOutput,
    GetAssetInput,
    GetAssetOutput,
    GetDraftPageInput,
    GetPageInput,
    GetPageOutput,
    PublishPageInput,
    PublishPageOutput,
    SavePlaceholderInput,
    SavePlaceholderOutput,
} from "./schemas";
import { UPLOAD_EXTENSIONS } from "./storage/constants";
import type { ObjectStorage } from "./storage/types";
import { isRecord } from "./type-guards";

const ROUTER_ERRORS = {
    BAD_REQUEST: { message: "Bad Request" },
    NOT_FOUND: { message: "Not Found" },
    CONFLICT: { message: "Conflict" },
    PAYLOAD_TOO_LARGE: { message: "Payload Too Large" },
    UNSUPPORTED_MEDIA_TYPE: { message: "Unsupported Media Type" },
    INTERNAL_SERVER_ERROR: { message: "Internal Server Error" },
} as const;

export interface UploadSettings {
    maxBytes: number;
    allowedContentTypes: readonly string[];
    expiresIn: number;
}

const extensionForType = (contentType: string): string => {
    const known = UPLOAD_EXTENSIONS[contentType];

    if (known !== undefined) {
        return known;
    }

    const subtype = contentType.split("/")[1] ?? "bin";
    const sanitized = subtype.replaceAll(/[^a-z0-9]+/giu, "");

    return sanitized.length > 0 ? sanitized.toLowerCase() : "bin";
};

const toAssetView = (asset: AssetRecord): AssetView => ({
    id: asset.id,
    status: asset.status,
    contentType: asset.contentType,
    size: asset.size,
    filename: asset.filename,
    pageId: asset.pageId,
    placeholderId: asset.placeholderId,
    url: asset.url,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
});

const validateDraftForPublish = async ({
    database,
    basePath,
    placeholders,
}: {
    database: ContentRepository;
    basePath: string;
    placeholders: Data[];
}): Promise<void> => {
    const assetPrefix = `${basePath === "/" ? "" : basePath}/assets/`;

    for (const item of placeholders) {
        if (item.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
            if (!isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.IMAGE, item.url)) {
                throw new ORPCError("BAD_REQUEST", {
                    message: "Draft contains an image URL that is not allowed.",
                });
            }

            if (item.url.startsWith(assetPrefix)) {
                const encodedId = item.url.slice(assetPrefix.length);

                if (
                    encodedId.length > 0 &&
                    !encodedId.includes("/") &&
                    !encodedId.includes("?")
                ) {
                    let assetId: string;

                    try {
                        assetId = decodeURIComponent(encodedId);
                    } catch {
                        throw new ORPCError("BAD_REQUEST", {
                            message: "Draft references an invalid asset URL.",
                        });
                    }

                    // oxlint-disable-next-line eslint/no-await-in-loop -- stop at the first invalid draft item
                    const asset = await database.getAsset(assetId);

                    if (
                        asset === null ||
                        asset.status !== ASSET_STATUS_ENUM.READY
                    ) {
                        throw new ORPCError("BAD_REQUEST", {
                            message:
                                "Draft references an asset that is not ready.",
                        });
                    }
                }
            }
        }

        if (
            item.type === PLACEHOLDER_TYPE_ENUM.LINK &&
            !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.LINK, item.link)
        ) {
            throw new ORPCError("BAD_REQUEST", {
                message: "Draft contains a link URL that is not allowed.",
            });
        }
    }
};

export interface RouterDependencies {
    basePath: string;
    storage: ObjectStorage;
    database: ContentRepository;
    upload: UploadSettings;
    uploadPath: `/${string}`;
}

export const createRaurusRouter = ({
    basePath,
    storage,
    database,
    upload,
    uploadPath,
}: RouterDependencies): AnyRouter => {
    const assetPath = (assetId: string): string =>
        `${basePath === "/" ? "" : basePath}/assets/${encodeURIComponent(assetId)}`;

    const routerBase = os.errors(ROUTER_ERRORS);

    const getPage = routerBase
        .meta(
            openapi({
                method: "GET",
                path: "/pages/{pageId}",
                operationId: "getPage",
                summary: "Get placeholders for a page",
                tags: ["pages"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 200,
            })
        )
        .input(GetPageInput)
        .output(GetPageOutput)
        .handler(async ({ input }) => {
            const { pageId } = input.params;
            const published = await database.getPublishedPage(pageId);
            const placeholders = published?.placeholders ?? [];

            return {
                status: 200,
                body: {
                    pageId,
                    placeholders: placeholders.map((item) => cloneData(item)),
                },
            };
        });

    const getDraftPage = routerBase
        .meta(
            openapi({
                method: "GET",
                path: "/pages/{pageId}/draft",
                operationId: "getDraftPage",
                summary: "Get draft placeholders for a page",
                tags: ["pages"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 200,
            })
        )
        .input(GetDraftPageInput)
        .output(GetPageOutput)
        .handler(async ({ input }) => {
            const { pageId } = input.params;
            const placeholders = await database.listPlaceholders(pageId);

            return {
                status: 200,
                body: {
                    pageId,
                    placeholders: placeholders.map((item) => cloneData(item)),
                },
            };
        });

    const publishPage = routerBase
        .meta(
            openapi({
                method: "POST",
                path: "/pages/{pageId}/publish",
                operationId: "publishPage",
                summary: "Publish a page snapshot",
                tags: ["pages"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 200,
            })
        )
        .input(PublishPageInput)
        .output(PublishPageOutput)
        .handler(async ({ input }) => {
            const { pageId } = input.params;
            const placeholders = await database.listPlaceholders(pageId);
            const published = await database.getPublishedPage(pageId);

            const unchanged =
                published === null
                    ? placeholders.length === 0
                    : placeholdersEqual(published.placeholders, placeholders);

            if (!unchanged) {
                await validateDraftForPublish({
                    database,
                    basePath,
                    placeholders,
                });
            }

            const snapshot = await database.publishPage(pageId);

            return {
                status: 200,
                body: {
                    pageId: snapshot.pageId,
                    placeholders: snapshot.placeholders.map((item) =>
                        cloneData(item)
                    ),
                    revision: snapshot.revision,
                    publishedAt: snapshot.publishedAt,
                    published: snapshot.published,
                },
            };
        });

    const savePlaceholder = routerBase
        .meta(
            openapi({
                method: "PUT",
                path: "/pages/{pageId}/placeholders/{placeholderId}",
                operationId: "savePlaceholder",
                summary: "Save a placeholder",
                tags: ["placeholders"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 200,
            })
        )
        .input(SavePlaceholderInput)
        .output(SavePlaceholderOutput)
        .handler(async ({ input }) => {
            const { pageId, placeholderId } = input.params;
            const data = input.body;

            if (data.placeholder_id !== placeholderId) {
                throw new ORPCError("BAD_REQUEST", {
                    message: "placeholder_id must match the URL.",
                });
            }

            if (
                data.type === PLACEHOLDER_TYPE_ENUM.IMAGE &&
                !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.IMAGE, data.url)
            ) {
                throw new ORPCError("BAD_REQUEST", {
                    message: "Image URL is not allowed.",
                });
            }

            if (
                data.type === PLACEHOLDER_TYPE_ENUM.LINK &&
                !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.LINK, data.link)
            ) {
                throw new ORPCError("BAD_REQUEST", {
                    message: "Link URL is not allowed.",
                });
            }

            await database.savePlaceholder(pageId, cloneData(data));

            return { status: 200, body: data };
        });

    const deletePlaceholder = routerBase
        .meta(
            openapi({
                method: "DELETE",
                path: "/pages/{pageId}/placeholders/{placeholderId}",
                operationId: "deletePlaceholder",
                summary: "Delete a placeholder",
                tags: ["placeholders"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 204,
            })
        )
        .input(DeletePlaceholderInput)
        .output(DeletePlaceholderOutput)
        .handler(async ({ input }) => {
            await database.deletePlaceholder(
                input.params.pageId,
                input.params.placeholderId
            );

            return { status: 204 };
        });

    const createAsset = routerBase
        .meta(
            openapi({
                method: "POST",
                path: "/assets",
                operationId: "createAsset",
                summary: "Create an asset upload target",
                tags: ["assets"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 201,
            })
        )
        .input(CreateAssetInput)
        .output(CreateAssetOutput)
        .handler(async ({ input }) => {
            const {
                filename,
                contentType,
                size = null,
                pageId = null,
                placeholderId = null,
            } = input.body;

            if (!upload.allowedContentTypes.includes(contentType)) {
                throw new ORPCError("UNSUPPORTED_MEDIA_TYPE", {
                    message: "Content type is not allowed.",
                });
            }

            if (size !== null && size > upload.maxBytes) {
                throw new ORPCError("PAYLOAD_TOO_LARGE", {
                    message: "File exceeds the upload size limit.",
                });
            }

            const now = new Date().toISOString();
            const id = crypto.randomUUID();
            const objectKey = `assets/${id}.${extensionForType(contentType)}`;

            const target = await storage.createUploadUrl({
                key: objectKey,
                contentType,
                expiresIn: upload.expiresIn,
                uploadPath,
            });

            const record: AssetRecord = {
                id,
                objectKey,
                status: ASSET_STATUS_ENUM.PENDING,
                contentType,
                size,
                filename,
                pageId,
                placeholderId,
                url: null,
                createdAt: now,
                updatedAt: now,
            };

            await database.saveAsset(record);

            return {
                status: 201,
                body: {
                    asset: toAssetView(record),
                    upload: target,
                },
            };
        });

    const completeAsset = routerBase
        .meta(
            openapi({
                method: "POST",
                path: "/assets/{assetId}/complete",
                operationId: "completeAsset",
                summary: "Complete an asset upload",
                tags: ["assets"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 200,
            })
        )
        .input(CompleteAssetInput)
        .output(CompleteAssetOutput)
        .handler(async ({ input }) => {
            const { assetId } = input.params;
            const record = await database.getAsset(assetId);

            if (record === null) {
                throw new ORPCError("NOT_FOUND", {
                    message: "Asset not found.",
                });
            }

            if (record.status === ASSET_STATUS_ENUM.READY) {
                return { status: 200, body: { asset: toAssetView(record) } };
            }

            const head = await storage.headObject(record.objectKey);

            if (head === null) {
                throw new ORPCError("CONFLICT", {
                    message: "Uploaded object was not found.",
                });
            }

            if (head.size > upload.maxBytes) {
                await storage.deleteObject(record.objectKey);
                await database.deleteAsset(record.id);
                throw new ORPCError("PAYLOAD_TOO_LARGE", {
                    message: "Uploaded file exceeds the upload size limit.",
                });
            }

            const publicUrl = storage.publicUrl?.(record.objectKey) ?? null;

            const ready: AssetRecord = {
                ...record,
                status: ASSET_STATUS_ENUM.READY,
                size: head.size,
                url: publicUrl ?? assetPath(record.id),
                updatedAt: new Date().toISOString(),
            };

            await database.saveAsset(ready);

            return { status: 200, body: { asset: toAssetView(ready) } };
        });

    const getAsset = routerBase
        .meta(
            openapi({
                method: "GET",
                path: "/assets/{assetId}",
                operationId: "getAsset",
                summary: "Fetch an asset",
                tags: ["assets"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 200,
            })
        )
        .input(GetAssetInput)
        .output(GetAssetOutput)
        .handler(async ({ input }) => {
            const { assetId } = input.params;
            const record = await database.getAsset(assetId);

            if (record === null || record.status !== ASSET_STATUS_ENUM.READY) {
                throw new ORPCError("NOT_FOUND", {
                    message: "Asset not found.",
                });
            }

            const publicUrl = storage.publicUrl?.(record.objectKey) ?? null;

            if (publicUrl !== null) {
                return { status: 302, headers: { location: publicUrl } };
            }

            const object = await storage.getObject(record.objectKey);

            if (object === null || object.body === null) {
                throw new ORPCError("NOT_FOUND", {
                    message: "Asset not found.",
                });
            }

            const headers: {
                "content-type": string;
                "cache-control": string;
                "x-content-type-options": string;
                "content-length"?: string;
                etag?: string;
            } = {
                "content-type": object.contentType ?? record.contentType,
                "cache-control": "public, max-age=31536000, immutable",
                "x-content-type-options": "nosniff",
            };

            if (object.contentLength !== null) {
                headers["content-length"] = String(object.contentLength);
            }

            if (object.etag !== null) {
                headers.etag = object.etag;
            }

            return { status: 200, headers, body: object.body };
        });

    const deleteAsset = routerBase
        .meta(
            openapi({
                method: "DELETE",
                path: "/assets/{assetId}",
                operationId: "deleteAsset",
                summary: "Delete an asset",
                tags: ["assets"],
                inputStructure: "detailed",
                outputStructure: "detailed",
                successStatus: 204,
            })
        )
        .input(DeleteAssetInput)
        .output(DeleteAssetOutput)
        .handler(async ({ input }) => {
            const { assetId } = input.params;
            const record = await database.getAsset(assetId);

            if (record === null) {
                throw new ORPCError("NOT_FOUND", {
                    message: "Asset not found.",
                });
            }

            await storage.deleteObject(record.objectKey);
            await database.deleteAsset(record.id);

            return { status: 204 };
        });

    return {
        getPage,
        getDraftPage,
        publishPage,
        savePlaceholder,
        deletePlaceholder,
        createAsset,
        completeAsset,
        getAsset,
        deleteAsset,
    };
};

// `@ark/aot` analyzes the type-stripped package build, where a direct
// `error.message` read on a callback parameter looks like an ArkType Type
// method read. Indexing by a key variable keeps the callback precompilable
// while preserving ORPC error handling.
const getErrorField = <K extends "code" | "data" | "message">(
    error: AnyORPCError,
    key: K
): AnyORPCError[K] => error[key];

export const errorResponseBodyEncoder = (error: AnyORPCError): unknown => {
    const code = String(getErrorField(error, "code"));

    const message =
        code === "INTERNAL_SERVER_ERROR"
            ? "Internal server error."
            : getErrorField(error, "message");

    const data: unknown = getErrorField(error, "data");

    if (isRecord(data) && Array.isArray(data["issues"])) {
        return {
            error: {
                code,
                message,
                issues: data["issues"],
            },
        };
    }

    return {
        error: {
            code,
            message,
        },
    };
};

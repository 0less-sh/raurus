import { ArkTypeToJsonSchemaConverter } from "@orpc/arktype";
import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferenceHandlerPlugin } from "@orpc/openapi/plugins";
import { COMMON_ERROR_STATUSES } from "@orpc/server";
import { BodyLimitPlugin } from "@orpc/server/fetch";

import {
    authorizationResponse,
    crossOriginResponse,
    defaultAuthorizationResult,
    isCrossOriginUnsafeRequest,
    isWithinBasePath,
    normalizeTrustedOrigins,
    resolveOperation,
} from "./authorization";
import type { RaurusAuthorization } from "./authorization";
import type { ContentRepository } from "./database/types";
import { createRaurusRouter, errorResponseBodyEncoder } from "./router";
import { errorResponseBodyJsonSchema } from "./schemas";
import type { ObjectStorage } from "./storage/types";
import { isUploadHandlingStorage } from "./storage/types";

const DEFAULT_PATH = "/_raurus/api";
const DEFAULT_MAX_BODY_BYTES = 1024 * 1024;
const DEFAULT_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
const DEFAULT_UPLOAD_EXPIRES_IN = 300;
const MAX_UPLOAD_EXPIRES_IN = 604_800;

const DEFAULT_ALLOWED_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/avif",
] as const;

export interface UploadOptions {
    maxBytes?: number;
    allowedContentTypes?: readonly string[];
    expiresIn?: number;
    /** URL path relative to `path` for local direct uploads. Defaults to "/uploads". */
    path?: string;
}

export interface DocsOptions {
    /** Display title for the Scalar reference UI and OpenAPI document. Defaults to "Raurus API". */
    title?: string;
    /** URL path relative to `path` for the Scalar UI. Defaults to "/docs". */
    path?: string;
    /** URL path relative to `path` for the OpenAPI JSON document. Defaults to "/spec.json". */
    specPath?: string;
}

export interface RaurusServerOptions {
    /** Full request pathname prefix. Defaults to `/_raurus/api`. */
    path?: string;
    storage: ObjectStorage;
    database: ContentRepository;
    upload?: UploadOptions;
    /** Maximum JSON request body size in bytes. Defaults to 1 MiB. */
    maxBodyBytes?: number;
    /** Scalar/OpenAPI reference. Defaults to enabled at `{path}/docs` and `{path}/spec.json`. Set false to disable. */
    docs?: DocsOptions | false;
    /**
     * Operation-aware authorization hook. When set, it is called for every
     * matched page, Placeholder, asset, and docs request.
     */
    authorize?: RaurusAuthorization;
    /**
     * Explicitly allow Placeholder/asset mutations without an authorizer.
     * Defaults to false: mutations are denied when `authorize` is absent.
     * Intended for local demos and tests only.
     */
    allowAnonymousWrites?: boolean;
    /**
     * Additional browser origins allowed to call the JSON API with cookies.
     * The request URL's own origin is always allowed.
     */
    trustedOrigins?: readonly string[];
}

export interface RaurusServer {
    /** Full request pathname prefix for the content API. */
    readonly path: string;
    fetch: (request: Request) => Promise<Response>;
}

interface ResolvedDocsOptions {
    title: string;
    path: `/${string}`;
    specPath: `/${string}`;
}

const normalizePath = (path: string, name: string): `/${string}` => {
    const trimmed = path.trim();
    if (trimmed.length === 0) {
        throw new TypeError(`${name} must not be empty.`);
    }

    const prefixed = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    const normalized = prefixed.replace(/\/+$/u, "");
    return `/${normalized.replace(/^\/+/u, "")}`;
};

const joinPath = (base: `/${string}`, sub: `/${string}`): `/${string}` => {
    if (base === "/") {
        return sub;
    }

    return sub === "/" ? base : `${base}${sub}`;
};

interface ResolvedUploadOptions {
    maxBytes: number;
    allowedContentTypes: readonly string[];
    expiresIn: number;
    path: `/${string}`;
}

const resolveUploadOptions = (
    basePath: `/${string}`,
    options: UploadOptions | undefined
): ResolvedUploadOptions => {
    const maxBytes = options?.maxBytes ?? DEFAULT_UPLOAD_MAX_BYTES;
    const expiresIn = options?.expiresIn ?? DEFAULT_UPLOAD_EXPIRES_IN;
    const allowedContentTypes =
        options?.allowedContentTypes ?? DEFAULT_ALLOWED_TYPES;
    const uploadPath = joinPath(
        basePath,
        normalizePath(options?.path ?? "/uploads", "upload.path")
    );

    if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
        throw new TypeError("upload.maxBytes must be a positive integer.");
    }

    if (
        !Number.isFinite(expiresIn) ||
        expiresIn <= 0 ||
        expiresIn > MAX_UPLOAD_EXPIRES_IN
    ) {
        throw new TypeError(
            `upload.expiresIn must be between 1 and ${MAX_UPLOAD_EXPIRES_IN} seconds.`
        );
    }

    return { maxBytes, allowedContentTypes, expiresIn, path: uploadPath };
};

const resolveDocsOptions = (
    options: DocsOptions | false | undefined
): ResolvedDocsOptions | false => {
    if (options === false) {
        return false;
    }

    return {
        title: options?.title ?? "Raurus API",
        path: normalizePath(options?.path ?? "/docs", "docs.path"),
        specPath: normalizePath(
            options?.specPath ?? "/spec.json",
            "docs.specPath"
        ),
    };
};

export const createRaurusServer = (
    options: RaurusServerOptions
): RaurusServer => {
    const basePath = normalizePath(options.path ?? DEFAULT_PATH, "path");
    const upload = resolveUploadOptions(basePath, options.upload);
    const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
    if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes <= 0) {
        throw new TypeError("maxBodyBytes must be a positive integer.");
    }

    const docs = resolveDocsOptions(options.docs);
    const { authorize } = options;
    const allowAnonymousWrites = options.allowAnonymousWrites === true;
    const trustedOrigins = normalizeTrustedOrigins(options.trustedOrigins);
    const router = createRaurusRouter({
        basePath,
        storage: options.storage,
        database: options.database,
        upload,
        uploadPath: upload.path,
    });

    const converter = new ArkTypeToJsonSchemaConverter({
        cache: true,
        fallback: {
            default: (ctx) => {
                if (ctx.code === "proto" && ctx.proto === ReadableStream) {
                    return {
                        ...ctx.base,
                        type: "string",
                        format: "binary",
                    };
                }

                return ctx.base;
            },
        },
    });

    const generator = new OpenAPIGenerator({ converters: [converter] });
    const generateSpec = async () =>
        await generator.generate(router, {
            version: "3.1.0",
            base: {
                info: {
                    title: docs === false ? "Raurus API" : docs.title,
                    version: "1.0.0",
                },
            },
            errorStatuses: COMMON_ERROR_STATUSES,
            errorResponseBodySchema: errorResponseBodyJsonSchema,
        });

    const handler = new OpenAPIHandler(router, {
        plugins:
            docs === false
                ? [new BodyLimitPlugin({ maxBodySize: maxBodyBytes })]
                : [
                      new BodyLimitPlugin({ maxBodySize: maxBodyBytes }),
                      new OpenAPIReferenceHandlerPlugin({
                          spec: generateSpec,
                          docsPath: docs.path,
                          specPath: docs.specPath,
                          provider: "scalar",
                          docsTitle: docs.title,
                      }),
                  ],
        errorStatuses: COMMON_ERROR_STATUSES,
        errorResponseBodyEncoder,
    });

    const uploadHandlingStorage = isUploadHandlingStorage(options.storage)
        ? options.storage
        : null;

    const fetch = async (request: Request): Promise<Response> => {
        try {
            if (uploadHandlingStorage !== null) {
                const uploadResponse =
                    await uploadHandlingStorage.handleUploadRequest(request, {
                        uploadPath: upload.path,
                        maxBytes: upload.maxBytes,
                    });
                if (uploadResponse !== null) {
                    return uploadResponse;
                }
            }

            const { pathname } = new URL(request.url);
            if (
                isWithinBasePath(pathname, basePath) &&
                isCrossOriginUnsafeRequest(request, trustedOrigins)
            ) {
                return crossOriginResponse();
            }

            const matchedOperation = resolveOperation(request, basePath, docs);
            if (matchedOperation !== null) {
                const authorization = authorize
                    ? await authorize({
                          request,
                          ...matchedOperation,
                      })
                    : defaultAuthorizationResult(
                          matchedOperation.operation,
                          allowAnonymousWrites
                      );
                const denied = authorizationResponse(authorization);
                if (denied !== null) {
                    return denied;
                }
            }

            const result = await handler.handle(request, { prefix: basePath });
            if (result.matched) {
                return result.response;
            }

            return Response.json(
                { error: { code: "NOT_FOUND", message: "Not found." } },
                { status: 404 }
            );
        } catch {
            return Response.json(
                {
                    error: {
                        code: "INTERNAL_SERVER_ERROR",
                        message: "Internal server error.",
                    },
                },
                { status: 500 }
            );
        }
    };

    return { fetch, path: basePath };
};

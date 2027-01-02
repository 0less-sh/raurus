import {
    isSafePlaceholderUrl,
    parsePlaceholderData,
    PLACEHOLDER_TYPE_ENUM,
} from "@raurus/core/placeholders";
import type { Data } from "@raurus/core/placeholders";

import { DEFAULT_ADMIN_PATH, DEFAULT_API_PATH } from "./constants";
import type { PageStore } from "./page-store";
import {
    isArray,
    isBoolean,
    isJsonValue,
    isRecord,
    isString,
} from "./type-guards";
import type { JsonValue } from "./type-guards";

export type Fetcher = (
    input: RequestInfo | URL,
    init?: RequestInit
) => Promise<Response>;

export interface HttpPageStoreOptions {
    /** Canonical Page id this store is bound to. */
    pageId: string;
    apiPath?: string;
    adminPath?: string;
    fetcher?: Fetcher;
}

const parseJson: (response: Response) => Promise<JsonValue | null> = async (
    response
) => {
    try {
        const body: unknown = await response.json();

        return isJsonValue(body) ? body : null;
    } catch {
        return null;
    }
};

const trimTrailingSlash = (value: string) => {
    const trimmed = value.trim();

    if (trimmed.length <= 1) {
        return trimmed.length === 0 ? "/" : trimmed;
    }

    return trimmed.replace(/\/+$/u, "");
};

const readErrorMessage = async (response: Response, fallback: string) => {
    try {
        const body: unknown = await response.json();

        if (
            isRecord(body) &&
            isRecord(body["error"]) &&
            isString(body["error"]["message"]) &&
            body["error"]["message"].length > 0
        ) {
            return body["error"]["message"];
        }
    } catch {
        return fallback;
    }

    return fallback;
};

/**
 * Raised when a server operation requires a fresh owner session.
 * Framework clients can catch it to revoke Edit capability and prompt login.
 */
export class PageAuthorizationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "PageAuthorizationError";
    }
}

const readCanEdit = async (response: Response) => {
    if (!response.ok) {
        return false;
    }

    const body = await parseJson(response);

    return isRecord(body) && body["canEdit"] === true;
};

const parsePlaceholderItems = (items: readonly JsonValue[]) => {
    const placeholders: Data[] = [];

    for (const item of items) {
        const parsed = parsePlaceholderData(item);

        if (
            parsed === null ||
            (parsed.type === PLACEHOLDER_TYPE_ENUM.IMAGE &&
                !isSafePlaceholderUrl(
                    PLACEHOLDER_TYPE_ENUM.IMAGE,
                    parsed.url
                )) ||
            (parsed.type === PLACEHOLDER_TYPE_ENUM.LINK &&
                !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.LINK, parsed.link))
        ) {
            throw new Error("A stored Placeholder is not valid.");
        }

        placeholders.push(parsed);
    }

    return placeholders;
};

const readJsonRecord = async (
    response: Response,
    fallbackMessage: string,
    malformedMessage: string
) => {
    if (!response.ok) {
        throw new Error(await readErrorMessage(response, fallbackMessage));
    }

    const body = await parseJson(response);

    if (!isRecord(body)) {
        throw new Error(malformedMessage);
    }

    return body;
};

const readPlaceholders = async (response: Response) => {
    const body = await readJsonRecord(
        response,
        `Unable to load page (${response.status}).`,
        "The page response is not valid."
    );

    const { placeholders } = body;

    if (!isArray(placeholders)) {
        throw new Error("The page response is not valid.");
    }

    return parsePlaceholderItems(placeholders);
};

const parseUploadTarget = (body: JsonValue | null) => {
    if (!isRecord(body)) {
        return null;
    }

    const { asset } = body;
    const { upload } = body;

    if (!isRecord(asset) || !isRecord(upload)) {
        return null;
    }

    const assetId = asset["id"];
    const uploadUrl = upload["url"];

    if (
        !isString(assetId) ||
        upload["method"] !== "PUT" ||
        !isString(uploadUrl) ||
        !isRecord(upload["headers"])
    ) {
        return null;
    }

    const uploadHeaders: Record<string, string> = {};

    for (const [key, value] of Object.entries(upload["headers"])) {
        if (isString(value)) {
            uploadHeaders[key] = value;
        }
    }

    return { assetId, uploadUrl, uploadHeaders };
};

const buildStore: (
    options: HttpPageStoreOptions,
    fetcher: Fetcher
) => PageStore = (options, fetcher) => {
    const apiPath = trimTrailingSlash(options.apiPath ?? DEFAULT_API_PATH);

    const adminPath = trimTrailingSlash(
        options.adminPath ?? DEFAULT_ADMIN_PATH
    );

    const { pageId } = options;
    const pageUrl = `${apiPath}/pages/${encodeURIComponent(pageId)}`;

    const loadPublishedPlaceholders = async () => {
        const response = await fetcher(pageUrl, {
            credentials: "same-origin",
        });

        return await readPlaceholders(response);
    };

    return {
        loadPublished: async () => {
            const sessionPromise = fetcher(`${adminPath}/session`, {
                credentials: "same-origin",
            }).catch(() => null);

            const response = await fetcher(pageUrl, {
                credentials: "same-origin",
            });

            const [placeholders, sessionResponse] = await Promise.all([
                readPlaceholders(response),
                sessionPromise,
            ]);

            const canEdit =
                sessionResponse === null
                    ? false
                    : await readCanEdit(sessionResponse);

            return { placeholders, canEdit };
        },
        loadPublishedPlaceholders,
        loadDraft: async () => {
            const response = await fetcher(`${pageUrl}/draft`, {
                credentials: "same-origin",
            });

            return await readPlaceholders(response);
        },
        savePlaceholder: async (data) => {
            let response: Response;

            try {
                response = await fetcher(
                    `${pageUrl}/placeholders/${encodeURIComponent(data.placeholder_id)}`,
                    {
                        method: "PUT",
                        credentials: "same-origin",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify(data),
                    }
                );
            } catch (error: unknown) {
                throw new Error(
                    "Saving failed. Check your connection and try again.",
                    { cause: error }
                );
            }

            if (!response.ok) {
                if (response.status === 401 || response.status === 403) {
                    throw new PageAuthorizationError(
                        "Session expired. Open the dashboard in a new tab to sign in, then try saving again."
                    );
                }

                throw new Error(
                    await readErrorMessage(
                        response,
                        `Saving failed (${response.status}). Try again.`
                    )
                );
            }
        },
        publish: async () => {
            const response = await fetcher(`${pageUrl}/publish`, {
                method: "POST",
                credentials: "same-origin",
            });

            if (!response.ok) {
                if (response.status === 401 || response.status === 403) {
                    throw new PageAuthorizationError(
                        "Session expired. Open the dashboard in a new tab to sign in, then try publishing again."
                    );
                }

                throw new Error(
                    await readErrorMessage(
                        response,
                        `Publish failed (${response.status}). Try again.`
                    )
                );
            }

            const body = await parseJson(response);

            if (!isRecord(body)) {
                throw new Error("The publish response is not valid.");
            }

            const { published } = body;
            const rawPlaceholders = body["placeholders"];

            if (!isBoolean(published) || !isArray(rawPlaceholders)) {
                throw new Error("The publish response is not valid.");
            }

            let placeholders: Data[];

            try {
                placeholders = parsePlaceholderItems(rawPlaceholders);
            } catch (error: unknown) {
                throw new Error("The publish response is not valid.", {
                    cause: error,
                });
            }

            return { published, placeholders };
        },
        uploadImage: async (
            file: File,
            context: { placeholderId: string | null }
        ) => {
            let createResponse: Response;

            try {
                createResponse = await fetcher(`${apiPath}/assets`, {
                    method: "POST",
                    credentials: "same-origin",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                        filename: file.name,
                        contentType: file.type,
                        size: file.size,
                        pageId,
                        placeholderId: context.placeholderId,
                    }),
                });
            } catch (error: unknown) {
                throw new Error(
                    "Image upload could not start. Check your connection and try again.",
                    { cause: error }
                );
            }

            if (!createResponse.ok) {
                if (
                    createResponse.status === 401 ||
                    createResponse.status === 403
                ) {
                    throw new PageAuthorizationError(
                        "Session expired. Open the dashboard in a new tab to sign in, then try uploading again."
                    );
                }

                throw new Error(
                    await readErrorMessage(
                        createResponse,
                        `Image upload could not start (${createResponse.status}).`
                    )
                );
            }

            const target = parseUploadTarget(await parseJson(createResponse));

            if (target === null) {
                throw new Error("The upload response is not valid.");
            }

            let uploadResponse: Response;

            try {
                uploadResponse = await fetcher(target.uploadUrl, {
                    method: "PUT",
                    credentials: "omit",
                    headers: target.uploadHeaders,
                    body: file,
                });
            } catch (error: unknown) {
                throw new Error(
                    "Image upload failed. Check your connection and try again.",
                    { cause: error }
                );
            }

            if (!uploadResponse.ok) {
                throw new Error(
                    `Image upload failed (${uploadResponse.status}).`
                );
            }

            const completeResponse = await fetcher(
                `${apiPath}/assets/${encodeURIComponent(target.assetId)}/complete`,
                { method: "POST", credentials: "same-origin" }
            );

            if (!completeResponse.ok) {
                await fetcher(
                    `${apiPath}/assets/${encodeURIComponent(target.assetId)}`,
                    { method: "DELETE", credentials: "same-origin" }
                ).catch(() => false);

                if (
                    completeResponse.status === 401 ||
                    completeResponse.status === 403
                ) {
                    throw new PageAuthorizationError(
                        "Session expired. Open the dashboard in a new tab to sign in, then try uploading again."
                    );
                }

                throw new Error(
                    await readErrorMessage(
                        completeResponse,
                        `Image upload could not be completed (${completeResponse.status}).`
                    )
                );
            }

            const completeBody = await parseJson(completeResponse);

            if (!isRecord(completeBody)) {
                throw new Error("The completed asset has no URL.");
            }

            const completedAsset = completeBody["asset"];

            if (!isRecord(completedAsset)) {
                throw new Error("The completed asset has no URL.");
            }

            const assetUrl = completedAsset["url"];

            if (!isString(assetUrl) || assetUrl.length === 0) {
                throw new Error("The completed asset has no URL.");
            }

            return assetUrl;
        },
        checkSession: async () => {
            try {
                const response = await fetcher(`${adminPath}/session`, {
                    credentials: "same-origin",
                });

                if (response.status === 401 || response.status === 403) {
                    return false;
                }

                if (!response.ok) {
                    return null;
                }

                return await readCanEdit(response);
            } catch {
                return null;
            }
        },
    };
};

export const createHttpPageStore = (options: HttpPageStoreOptions) => {
    const fetcher: Fetcher =
        options.fetcher ??
        (async (input, init) => await globalThis.fetch(input, init));

    return buildStore(options, fetcher);
};

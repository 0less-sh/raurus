import type { Data } from "@raurus/core-ui";

import {
    ADMIN_PATH,
    API_PATH,
    isRecord,
    parsePlaceholderItems,
    toPlaceholderMap,
} from "./data";

export class AuthorizationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "AuthorizationError";
    }
}

const parseJson = async (response: Response): Promise<unknown> => {
    try {
        return await response.json();
    } catch {
        return null;
    }
};

const readErrorMessage = async (
    response: Response,
    fallback: string
): Promise<string> => {
    try {
        const body: unknown = await response.json();
        if (
            isRecord(body) &&
            isRecord(body["error"]) &&
            typeof body["error"]["message"] === "string" &&
            body["error"]["message"].length > 0
        ) {
            return body["error"]["message"];
        }
    } catch {
        // Use the fallback below.
    }
    return fallback;
};

const encodePageId = (pageId: string): string => encodeURIComponent(pageId);

export const fetchSessionCanEdit = async (): Promise<boolean> => {
    const response = await fetch(`${ADMIN_PATH}/session`, {
        credentials: "same-origin",
    });
    if (response.status === 401 || response.status === 403) {
        return false;
    }
    if (!response.ok) {
        throw new Error(`Unable to check session (${response.status}).`);
    }
    const body: unknown = await parseJson(response);
    return isRecord(body) && body["canEdit"] === true;
};

export const readPlaceholders = async (
    response: Response
): Promise<Map<string, Data>> => {
    if (!response.ok) {
        throw new Error(
            await readErrorMessage(
                response,
                `Unable to load page (${response.status}).`
            )
        );
    }
    const body: unknown = await parseJson(response);
    if (!isRecord(body) || !Array.isArray(body["placeholders"])) {
        throw new Error("The page response is not valid.");
    }
    return toPlaceholderMap(parsePlaceholderItems(body["placeholders"]));
};

export const loadPublishedPage = async (
    pageId: string
): Promise<Map<string, Data>> => {
    const response = await fetch(`${API_PATH}/pages/${encodePageId(pageId)}`, {
        credentials: "same-origin",
    });
    return await readPlaceholders(response);
};

export const loadDraftPage = async (
    pageId: string
): Promise<Map<string, Data>> => {
    const response = await fetch(
        `${API_PATH}/pages/${encodePageId(pageId)}/draft`,
        { credentials: "same-origin" }
    );
    return await readPlaceholders(response);
};

export const savePlaceholder = async (
    pageId: string,
    data: Data
): Promise<void> => {
    let response: Response;
    try {
        response = await fetch(
            `${API_PATH}/pages/${encodePageId(pageId)}/placeholders/${encodeURIComponent(data.placeholder_id)}`,
            {
                method: "PUT",
                credentials: "same-origin",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(data),
            }
        );
    } catch {
        throw new Error("Saving failed. Check your connection and try again.");
    }
    if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
            throw new AuthorizationError(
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
};

export interface PublishResult {
    published: boolean;
    placeholders: Map<string, Data>;
}

export const publishPage = async (pageId: string): Promise<PublishResult> => {
    let response: Response;
    try {
        response = await fetch(
            `${API_PATH}/pages/${encodePageId(pageId)}/publish`,
            {
                method: "POST",
                credentials: "same-origin",
            }
        );
    } catch {
        throw new Error("Publish failed. Check your connection and try again.");
    }
    if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
            throw new AuthorizationError(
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
    const body: unknown = await parseJson(response);
    if (
        !isRecord(body) ||
        typeof body["published"] !== "boolean" ||
        !Array.isArray(body["placeholders"])
    ) {
        throw new Error("The publish response is not valid.");
    }
    try {
        return {
            published: body["published"],
            placeholders: toPlaceholderMap(
                parsePlaceholderItems(body["placeholders"])
            ),
        };
    } catch {
        throw new Error("The publish response is not valid.");
    }
};

interface UploadTarget {
    assetId: string;
    uploadUrl: string;
    uploadHeaders: Record<string, string>;
}

const parseUploadTarget = (body: unknown): UploadTarget | null => {
    if (
        !isRecord(body) ||
        !isRecord(body["asset"]) ||
        typeof body["asset"]["id"] !== "string" ||
        !isRecord(body["upload"]) ||
        body["upload"]["method"] !== "PUT" ||
        typeof body["upload"]["url"] !== "string" ||
        !isRecord(body["upload"]["headers"])
    ) {
        return null;
    }
    const uploadHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(body["upload"]["headers"])) {
        if (typeof value === "string") {
            uploadHeaders[key] = value;
        }
    }
    return {
        assetId: body["asset"]["id"],
        uploadUrl: body["upload"]["url"],
        uploadHeaders,
    };
};

export interface UploadImageInput {
    file: File;
    pageId: string;
    placeholderId: string | null;
}

export const uploadImage = async ({
    file,
    pageId,
    placeholderId,
}: UploadImageInput): Promise<string> => {
    let createResponse: Response;
    try {
        createResponse = await fetch(`${API_PATH}/assets`, {
            method: "POST",
            credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                filename: file.name,
                contentType: file.type,
                size: file.size,
                pageId,
                placeholderId,
            }),
        });
    } catch {
        throw new Error(
            "Image upload could not start. Check your connection and try again."
        );
    }
    if (!createResponse.ok) {
        if (createResponse.status === 401 || createResponse.status === 403) {
            throw new AuthorizationError(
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
        uploadResponse = await fetch(target.uploadUrl, {
            method: "PUT",
            credentials: "omit",
            headers: target.uploadHeaders,
            body: file,
        });
    } catch {
        throw new Error(
            "Image upload failed. Check your connection and try again."
        );
    }
    if (!uploadResponse.ok) {
        throw new Error(`Image upload failed (${uploadResponse.status}).`);
    }

    const completeResponse = await fetch(
        `${API_PATH}/assets/${encodeURIComponent(target.assetId)}/complete`,
        { method: "POST", credentials: "same-origin" }
    );
    if (!completeResponse.ok) {
        await fetch(
            `${API_PATH}/assets/${encodeURIComponent(target.assetId)}`,
            {
                method: "DELETE",
                credentials: "same-origin",
            }
        ).catch(() => false);
        if (
            completeResponse.status === 401 ||
            completeResponse.status === 403
        ) {
            throw new AuthorizationError(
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
    const completeBody: unknown = await parseJson(completeResponse);
    if (
        !isRecord(completeBody) ||
        !isRecord(completeBody["asset"]) ||
        typeof completeBody["asset"]["url"] !== "string" ||
        completeBody["asset"]["url"].length === 0
    ) {
        throw new Error("The completed asset has no URL.");
    }
    return completeBody["asset"]["url"];
};

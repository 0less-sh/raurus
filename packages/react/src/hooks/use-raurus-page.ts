"use client";

import type {
    Data,
    ImageResolver,
    RaurusOptions,
    SaveHandler,
    SaveStatus,
} from "@raurus/core-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { isRecord } from "../type-guards";
import { usePathname } from "./use-pathname";

type Fetcher = (
    input: RequestInfo | URL,
    init?: RequestInit
) => Promise<Response>;

const DEFAULT_API_PATH = "/_raurus/api";
const DEFAULT_ADMIN_PATH = "/_raurus";
const DEFAULT_DEBOUNCE_MS = 700;

const trimTrailingSlash = (value: string): string => {
    const trimmed = value.trim();
    if (trimmed.length <= 1) {
        return trimmed.length === 0 ? "/" : trimmed;
    }
    return trimmed.replace(/\/+$/u, "");
};

const isPlaceholderData = (value: unknown): value is Data => {
    if (!isRecord(value) || typeof value["placeholder_id"] !== "string") {
        return false;
    }
    if (value["type"] === "text") {
        return typeof value["content"] === "string";
    }
    if (value["type"] === "image") {
        return typeof value["url"] === "string";
    }
    if (value["type"] === "link") {
        return (
            typeof value["text"] === "string" &&
            typeof value["link"] === "string"
        );
    }
    return false;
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
        // Fall through to the generic message.
    }
    return fallback;
};

const parseJson = async (response: Response): Promise<unknown> => {
    try {
        return await response.json();
    } catch {
        return null;
    }
};

class AuthorizationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "AuthorizationError";
    }
}

const readCanEdit = async (response: Response): Promise<boolean> => {
    if (!response.ok) {
        return false;
    }
    const body: unknown = await parseJson(response);
    return isRecord(body) && body["canEdit"] === true;
};

const loadPage = async (
    fetcher: Fetcher,
    apiPath: string,
    adminPath: string,
    pageId: string
): Promise<{
    initialPlaceholders: Map<string, Data>;
    canEdit: boolean;
}> => {
    const sessionRequest = fetcher(`${adminPath}/session`, {
        credentials: "same-origin",
    }).catch(() => null);
    const [pageResponse, sessionResponse] = await Promise.all([
        fetcher(`${apiPath}/pages/${encodeURIComponent(pageId)}`, {
            credentials: "same-origin",
        }),
        sessionRequest,
    ]);
    if (!pageResponse.ok) {
        throw new Error(
            await readErrorMessage(
                pageResponse,
                `Unable to load page (${pageResponse.status}).`
            )
        );
    }
    const pageBody: unknown = await parseJson(pageResponse);
    if (!isRecord(pageBody) || !Array.isArray(pageBody["placeholders"])) {
        throw new Error("The page response is not valid.");
    }
    const placeholders: Data[] = [];
    for (const item of pageBody["placeholders"]) {
        if (!isPlaceholderData(item)) {
            throw new Error("A stored Placeholder is not valid.");
        }
        placeholders.push(item);
    }
    return {
        initialPlaceholders: new Map(
            placeholders.map((placeholder) => [
                placeholder.placeholder_id,
                placeholder,
            ])
        ),
        canEdit:
            sessionResponse === null
                ? false
                : await readCanEdit(sessionResponse),
    };
};

interface SaveBatchInput {
    fetcher: Fetcher;
    apiPath: string;
    pageId: string;
    entries: readonly (readonly [string, Data])[];
    restore: (placeholderId: string, data: Data) => void;
}

const saveBatch = async ({
    fetcher,
    apiPath,
    pageId,
    entries,
    restore,
}: SaveBatchInput): Promise<void> => {
    const [head, ...rest] = entries;
    if (head === undefined) {
        return;
    }
    const [placeholderId, data] = head;
    let response: Response;
    try {
        response = await fetcher(
            `${apiPath}/pages/${encodeURIComponent(pageId)}/placeholders/${encodeURIComponent(placeholderId)}`,
            {
                method: "PUT",
                credentials: "same-origin",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(data),
            }
        );
    } catch {
        restore(placeholderId, data);
        throw new Error("Saving failed. Check your connection and try again.");
    }
    if (!response.ok) {
        restore(placeholderId, data);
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
    await saveBatch({ fetcher, apiPath, pageId, entries: rest, restore });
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

interface UploadImageInput {
    fetcher: Fetcher;
    apiPath: string;
    pageId: string;
    placeholderId: string | null;
    file: File;
}

const uploadImage = async ({
    fetcher,
    apiPath,
    pageId,
    placeholderId,
    file,
}: UploadImageInput): Promise<string> => {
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
        uploadResponse = await fetcher(target.uploadUrl, {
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

    const completeResponse = await fetcher(
        `${apiPath}/assets/${encodeURIComponent(target.assetId)}/complete`,
        { method: "POST", credentials: "same-origin" }
    );
    if (!completeResponse.ok) {
        await fetcher(
            `${apiPath}/assets/${encodeURIComponent(target.assetId)}`,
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

export interface UseRaurusPageOptions {
    apiPath?: string;
    adminPath?: string;
    debounceMs?: number;
    fetcher?: Fetcher;
}

export interface UseRaurusPageResult {
    loading: boolean;
    error: string | null;
    initialPlaceholders: Map<string, Data> | null;
    canEdit: boolean;
    saveStatus: SaveStatus;
    adminPath: string;
    handlePlaceholderChange: NonNullable<RaurusOptions["onPlaceholderChange"]>;
    handleSelectedChange: NonNullable<RaurusOptions["onSelectedChange"]>;
    handleSave: SaveHandler;
    resolveImage: ImageResolver;
}

interface PageLoadState {
    key: string;
    loading: boolean;
    error: string | null;
    initialPlaceholders: Map<string, Data> | null;
    canEdit: boolean;
}

export const useRaurusPage = (
    options: UseRaurusPageOptions = {}
): UseRaurusPageResult => {
    const pageId = usePathname();
    const apiPath = trimTrailingSlash(options.apiPath ?? DEFAULT_API_PATH);
    const adminPath = trimTrailingSlash(
        options.adminPath ?? DEFAULT_ADMIN_PATH
    );
    const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
    const fetcher = useMemo<Fetcher>(
        () =>
            options.fetcher ??
            (async (input, init) => await globalThis.fetch(input, init)),
        [options.fetcher]
    );
    const loadKey = `${pageId}\u0000${apiPath}\u0000${adminPath}`;

    const [loadState, setLoadState] = useState<PageLoadState>({
        key: "",
        loading: true,
        error: null,
        initialPlaceholders: null,
        canEdit: false,
    });
    const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");

    const mountedRef = useRef(true);
    const dirtyRef = useRef(new Map<string, Data>());
    const selectedIdRef = useRef<string | null>(null);
    const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined
    );
    const saveChainRef = useRef<Promise<unknown>>(Promise.resolve());
    const authExpiredRef = useRef(false);

    const current =
        loadState.key === loadKey
            ? loadState
            : {
                  loading: true,
                  error: null,
                  initialPlaceholders: null,
                  canEdit: false,
              };

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            clearTimeout(timerRef.current);
            timerRef.current = undefined;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        dirtyRef.current.clear();
        selectedIdRef.current = null;
        clearTimeout(timerRef.current);
        timerRef.current = undefined;

        const load = async (): Promise<void> => {
            try {
                const loaded = await loadPage(
                    fetcher,
                    apiPath,
                    adminPath,
                    pageId
                );
                if (cancelled) {
                    return;
                }
                setLoadState({
                    key: loadKey,
                    loading: false,
                    error: null,
                    initialPlaceholders: loaded.initialPlaceholders,
                    canEdit: loaded.canEdit,
                });
                setSaveStatus("idle");
            } catch (error: unknown) {
                if (cancelled) {
                    return;
                }
                setLoadState({
                    key: loadKey,
                    loading: false,
                    error:
                        error instanceof Error && error.message.length > 0
                            ? error.message
                            : "Unable to load page content.",
                    initialPlaceholders: null,
                    canEdit: false,
                });
            }
        };
        void load();

        return () => {
            cancelled = true;
        };
    }, [adminPath, apiPath, fetcher, loadKey, pageId]);

    const updateCanEdit = useCallback(
        (value: boolean) => {
            setLoadState((previous) =>
                previous.key === loadKey
                    ? { ...previous, canEdit: value }
                    : previous
            );
        },
        [loadKey]
    );

    const sessionCheckRef = useRef<Promise<void> | null>(null);
    const refreshCanEdit = useCallback(async (): Promise<void> => {
        const existing = sessionCheckRef.current;
        if (existing !== null) {
            await existing;
            return;
        }
        const task = (async (): Promise<void> => {
            try {
                const response = await fetcher(`${adminPath}/session`, {
                    credentials: "same-origin",
                });
                if (response.status === 401 || response.status === 403) {
                    updateCanEdit(false);
                    return;
                }
                if (!response.ok) {
                    return;
                }
                updateCanEdit(await readCanEdit(response));
            } catch {
                // Transient network failures keep the current capability; focus retries later.
            }
        })();
        sessionCheckRef.current = task;
        await task;
        if (sessionCheckRef.current === task) {
            sessionCheckRef.current = null;
        }
    }, [adminPath, fetcher, updateCanEdit]);

    useEffect(() => {
        const onFocus = (): void => {
            void refreshCanEdit();
        };
        const onVisibilityChange = (): void => {
            if (document.visibilityState === "visible") {
                void refreshCanEdit();
            }
        };
        window.addEventListener("focus", onFocus);
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => {
            window.removeEventListener("focus", onFocus);
            document.removeEventListener(
                "visibilitychange",
                onVisibilityChange
            );
        };
    }, [refreshCanEdit]);

    const flushSave = useCallback(async (): Promise<void> => {
        clearTimeout(timerRef.current);
        timerRef.current = undefined;
        const restore = (placeholderId: string, data: Data) => {
            if (!dirtyRef.current.has(placeholderId)) {
                dirtyRef.current.set(placeholderId, data);
            }
        };
        const run = async (): Promise<void> => {
            if (dirtyRef.current.size === 0) {
                return;
            }
            if (mountedRef.current) {
                setSaveStatus("saving");
            }
            const drain = async (): Promise<void> => {
                if (dirtyRef.current.size === 0) {
                    return;
                }
                const entries = [...dirtyRef.current.entries()];
                dirtyRef.current.clear();
                await saveBatch({
                    fetcher,
                    apiPath,
                    pageId,
                    entries,
                    restore,
                });
                await drain();
            };
            await drain();
            if (authExpiredRef.current) {
                authExpiredRef.current = false;
                updateCanEdit(true);
            }
            if (mountedRef.current) {
                setSaveStatus("saved");
            }
        };
        const previous = saveChainRef.current.catch(() => false);
        const task = previous.then(run);
        saveChainRef.current = task.catch(() => false);
        try {
            await task;
        } catch (error: unknown) {
            if (mountedRef.current) {
                setSaveStatus("error");
            }
            throw error;
        }
    }, [apiPath, fetcher, pageId, updateCanEdit]);

    const handlePlaceholderChange = useCallback<
        NonNullable<RaurusOptions["onPlaceholderChange"]>
    >(
        (data, details) => {
            if (details.reason === "capture") {
                return;
            }
            dirtyRef.current.set(data.placeholder_id, data);
            if (mountedRef.current) {
                setSaveStatus("saving");
            }
            clearTimeout(timerRef.current);
            timerRef.current = setTimeout(() => {
                timerRef.current = undefined;
                void flushSave().catch(() => false);
            }, debounceMs);
        },
        [debounceMs, flushSave]
    );

    const handleSelectedChange = useCallback<
        NonNullable<RaurusOptions["onSelectedChange"]>
    >((selected) => {
        selectedIdRef.current = selected[0] ?? null;
    }, []);

    const handleSave = useCallback<SaveHandler>(async () => {
        await flushSave();
    }, [flushSave]);

    const resolveImage = useCallback<ImageResolver>(
        async (file) => {
            try {
                return await uploadImage({
                    fetcher,
                    apiPath,
                    pageId,
                    placeholderId: selectedIdRef.current,
                    file,
                });
            } catch (error: unknown) {
                if (error instanceof AuthorizationError) {
                    authExpiredRef.current = true;
                    updateCanEdit(false);
                }
                throw error;
            }
        },
        [apiPath, fetcher, pageId, updateCanEdit]
    );

    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => {
            if (dirtyRef.current.size > 0) {
                event.preventDefault();
            }
        };
        window.addEventListener("beforeunload", warn);
        return () => {
            window.removeEventListener("beforeunload", warn);
        };
    }, []);

    return {
        loading: current.loading,
        error: current.error,
        initialPlaceholders: current.initialPlaceholders,
        canEdit: current.canEdit,
        saveStatus,
        adminPath,
        handlePlaceholderChange,
        handleSelectedChange,
        handleSave,
        resolveImage,
    };
};

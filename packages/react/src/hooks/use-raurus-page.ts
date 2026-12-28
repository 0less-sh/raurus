"use client";

import {
    PLACEHOLDER_CHANGE_REASON_ENUM,
    PLACEHOLDER_TYPE_ENUM,
    SAVE_STATUS_ENUM,
} from "@raurus/core-ui";
import type {
    Data,
    ImageResolver,
    RaurusOptions,
    SaveHandler,
    SaveStatus,
} from "@raurus/core-ui";
import { createRaurusPagePaths, normalizePageId } from "@raurus/shared";
import type { RaurusPagePaths, RaurusTranslator } from "@raurus/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
    isArray,
    isBoolean,
    isError,
    isJsonValue,
    isRecord,
    isString,
} from "../type-guards";
import type { JsonValue } from "../type-guards";
import {
    DEFAULT_ADMIN_PATH,
    DEFAULT_API_PATH,
    DEFAULT_DEBOUNCE_MS,
    EMPTY_LOAD,
    PAGE_LOAD_SOURCE_ENUM,
} from "./constants";
import type { PageLoadSource } from "./constants";
import { usePathname } from "./use-pathname";

type Fetcher = (
    input: RequestInfo | URL,
    init?: RequestInit
) => Promise<Response>;

export interface RaurusPageSnapshot {
    pageId: string;
    placeholders: Data[];
    canEdit: boolean;
    /** Owner-only hint computed server-side; custom snapshots may omit it. */
    hasUnpublishedDraft?: boolean;
    /** Locale resolved by the server adapter for this snapshot. */
    locale?: string;
}

const DEFAULT_PAGE_PATHS = createRaurusPagePaths();

const trimTrailingSlash = (value: string) => {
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

    if (value["type"] === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return typeof value["content"] === "string";
    }

    if (value["type"] === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return (
            typeof value["url"] === "string" && typeof value["alt"] === "string"
        );
    }

    if (value["type"] === PLACEHOLDER_TYPE_ENUM.LINK) {
        return (
            typeof value["text"] === "string" &&
            typeof value["link"] === "string"
        );
    }

    return false;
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

class AuthorizationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "AuthorizationError";
    }
}

const readCanEdit = async (response: Response) => {
    if (!response.ok) {
        return false;
    }

    const body: unknown = await parseJson(response);

    return isRecord(body) && body["canEdit"] === true;
};

const parsePlaceholderItems = (items: readonly JsonValue[]) => {
    const placeholders: Data[] = [];

    for (const item of items) {
        if (!isPlaceholderData(item)) {
            throw new Error("A stored Placeholder is not valid.");
        }

        placeholders.push(item);
    }

    return placeholders;
};

const readPlaceholders = async (response: Response) => {
    if (!response.ok) {
        throw new Error(
            await readErrorMessage(
                response,
                `Unable to load page (${response.status}).`
            )
        );
    }

    const pageBody: unknown = await parseJson(response);

    if (!isRecord(pageBody)) {
        throw new Error("The page response is not valid.");
    }

    const { placeholders } = pageBody;

    if (!isArray(placeholders)) {
        throw new Error("The page response is not valid.");
    }

    return parsePlaceholderItems(placeholders);
};

const errorMessage = (error: Error | undefined, fallback: string) =>
    error !== undefined && error.message.length > 0 ? error.message : fallback;

const toPlaceholderMap = (placeholders: readonly Data[]) =>
    new Map(
        placeholders.map((placeholder) => [
            placeholder.placeholder_id,
            placeholder,
        ])
    );

interface PublishResponse {
    published: boolean;
    placeholders: Map<string, Data>;
}

const parsePublishResponse: (body: JsonValue | null) => PublishResponse = (
    body
) => {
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

    return {
        published,
        placeholders: toPlaceholderMap(placeholders),
    };
};

const samePlaceholderData = (left: Data, right: Data) => {
    if (
        left.placeholder_id !== right.placeholder_id ||
        left.type !== right.type
    ) {
        return false;
    }

    if (
        left.type === PLACEHOLDER_TYPE_ENUM.TEXT &&
        right.type === PLACEHOLDER_TYPE_ENUM.TEXT
    ) {
        return left.content === right.content;
    }

    if (
        left.type === PLACEHOLDER_TYPE_ENUM.IMAGE &&
        right.type === PLACEHOLDER_TYPE_ENUM.IMAGE
    ) {
        return left.url === right.url && left.alt === right.alt;
    }

    if (
        left.type === PLACEHOLDER_TYPE_ENUM.LINK &&
        right.type === PLACEHOLDER_TYPE_ENUM.LINK
    ) {
        return left.link === right.link && left.text === right.text;
    }

    return false;
};

const placeholderMapsEqual = (
    left: ReadonlyMap<string, Data>,
    right: ReadonlyMap<string, Data>
) => {
    if (left.size !== right.size) {
        return false;
    }

    for (const [id, data] of left) {
        const other = right.get(id);

        if (other === undefined || !samePlaceholderData(data, other)) {
            return false;
        }
    }

    return true;
};

const loadSession = async (fetcher: Fetcher, adminPath: string) => {
    const sessionRequest = fetcher(`${adminPath}/session`, {
        credentials: "same-origin",
    }).catch(() => null);

    const sessionResponse = await sessionRequest;

    return sessionResponse === null
        ? false
        : await readCanEdit(sessionResponse);
};

const loadPublishedPage = async (
    fetcher: Fetcher,
    apiPath: string,
    adminPath: string,
    pageId: string
) => {
    const sessionPromise = loadSession(fetcher, adminPath);

    const pageResponse = await fetcher(
        `${apiPath}/pages/${encodeURIComponent(pageId)}`,
        { credentials: "same-origin" }
    );

    const [placeholders, canEdit] = await Promise.all([
        readPlaceholders(pageResponse),
        sessionPromise,
    ]);

    return {
        initialPlaceholders: toPlaceholderMap(placeholders),
        canEdit,
    };
};

const loadPublishedPlaceholders = async (
    fetcher: Fetcher,
    apiPath: string,
    pageId: string
) => {
    const response = await fetcher(
        `${apiPath}/pages/${encodeURIComponent(pageId)}`,
        { credentials: "same-origin" }
    );

    return toPlaceholderMap(await readPlaceholders(response));
};

const loadDraftPage = async (
    fetcher: Fetcher,
    apiPath: string,
    pageId: string
) => {
    const response = await fetcher(
        `${apiPath}/pages/${encodeURIComponent(pageId)}/draft`,
        { credentials: "same-origin" }
    );

    return toPlaceholderMap(await readPlaceholders(response));
};

interface SaveBatchInput {
    fetcher: Fetcher;
    apiPath: string;
    pageId: string;
    entries: readonly (readonly [string, Data])[];
    restore: (placeholderId: string, data: Data) => void;
    onSaved: (placeholderId: string, data: Data) => void;
}

const saveBatch = async ({
    fetcher,
    apiPath,
    pageId,
    entries,
    restore,
    onSaved,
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
    } catch (error: unknown) {
        restore(placeholderId, data);
        throw new Error("Saving failed. Check your connection and try again.", {
            cause: error,
        });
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

    onSaved(placeholderId, data);
    await saveBatch({
        fetcher,
        apiPath,
        pageId,
        entries: rest,
        restore,
        onSaved,
    });
};

interface UploadTarget {
    assetId: string;
    uploadUrl: string;
    uploadHeaders: Record<string, string>;
}

const parseUploadTarget: (body: JsonValue | null) => UploadTarget | null = (
    body
) => {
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
}: UploadImageInput) => {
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
    } catch (error: unknown) {
        throw new Error(
            "Image upload could not start. Check your connection and try again.",
            { cause: error }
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
    } catch (error: unknown) {
        throw new Error(
            "Image upload failed. Check your connection and try again.",
            { cause: error }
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
};

export interface UseRaurusPageOptions {
    apiPath?: string;
    adminPath?: string;
    debounceMs?: number;
    fetcher?: Fetcher;
    /** Explicit resolved page id. Defaults to resolving the current browser pathname. */
    pageId?: string;
    /** Page path policy used to resolve the current pathname and locale. */
    pagePaths?: RaurusPagePaths;
    /** Locale resolved by the application i18n runtime for the current Page. */
    locale?: string;
    /** Locale-bound Raurus UI copy translator forwarded to the Provider. */
    translator?: RaurusTranslator;
    /** Serializable server snapshot for the initial render. */
    initialSnapshot?: RaurusPageSnapshot | null;
    /** Notifies the caller whether unsaved draft changes are pending. */
    onDirtyChange?: (dirty: boolean) => void;
    /** Lets a router block or flush navigation while draft changes are pending. */
    blocker?: () => Promise<boolean>;
    /** Exposes the flush function so a router can await draft saves before navigating. */
    registerFlush?: (flush: (() => Promise<void>) | null) => void;
}

export interface UseRaurusPageResult {
    pageId: string;
    locale: string | null;
    loading: boolean;
    error: string | null;
    initialPlaceholders: Map<string, Data> | null;
    canEdit: boolean;
    saveStatus: SaveStatus;
    adminPath: string;
    isDirty: boolean;
    /** True when the saved Draft differs from the Published page. */
    hasUnpublishedDraft: boolean;
    flushSave: () => Promise<void>;
    blockNavigation: () => Promise<boolean>;
    handleEditModeChange: (editMode: boolean) => void;
    handlePlaceholderChange: NonNullable<RaurusOptions["onPlaceholderChange"]>;
    handleSelectedChange: NonNullable<RaurusOptions["onSelectedChange"]>;
    handleSave: SaveHandler;
    handlePublish: () => Promise<boolean>;
    resolveImage: ImageResolver;
}

interface PageLoadState {
    key: string;
    loading: boolean;
    error: string | null;
    initialPlaceholders: Map<string, Data> | null;
    canEdit: boolean;
    source: PageLoadSource;
}

// oxlint-disable-next-line eslint/complexity -- page load/edit/publish state machine
export const useRaurusPage = (options: UseRaurusPageOptions = {}) => {
    const pathname = usePathname();
    const pagePaths = options.pagePaths ?? DEFAULT_PAGE_PATHS;

    const resolvedPageId = pagePaths.resolvePageId(
        options.locale === undefined
            ? { pathname }
            : { locale: options.locale, pathname }
    );

    const apiPath = trimTrailingSlash(options.apiPath ?? DEFAULT_API_PATH);

    const adminPath = trimTrailingSlash(
        options.adminPath ?? DEFAULT_ADMIN_PATH
    );

    const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
    const snapshot = options.initialSnapshot ?? null;

    const snapshotPageId =
        snapshot === null ? null : normalizePageId(snapshot.pageId);

    const explicitPageId =
        options.pageId === undefined ? null : normalizePageId(options.pageId);

    const snapshotMatchesRoute =
        explicitPageId === null
            ? typeof window === "undefined" || resolvedPageId === snapshotPageId
            : explicitPageId === snapshotPageId;

    const snapshotUsable =
        snapshot !== null && snapshotPageId !== null && snapshotMatchesRoute;

    let pageId = explicitPageId ?? resolvedPageId;

    if (explicitPageId === null && snapshotUsable && snapshotPageId !== null) {
        pageId = snapshotPageId;
    }

    const fetcher = useMemo<Fetcher>(
        () =>
            options.fetcher ??
            (async (input, init) => await globalThis.fetch(input, init)),
        [options.fetcher]
    );

    const loadKey = `${pageId}\u0000${apiPath}\u0000${adminPath}`;
    const matchingSnapshot = snapshotUsable ? snapshot : null;
    const snapshotKey = matchingSnapshot === null ? "" : loadKey;

    const matchingMap = useMemo(
        () =>
            matchingSnapshot === null
                ? null
                : toPlaceholderMap(matchingSnapshot.placeholders),
        [matchingSnapshot]
    );

    const [loadState, setLoadState] = useState<PageLoadState>(() =>
        matchingSnapshot === null || matchingMap === null
            ? { key: "", ...EMPTY_LOAD }
            : {
                  key: loadKey,
                  loading: false,
                  error: null,
                  initialPlaceholders: matchingMap,
                  canEdit: matchingSnapshot.canEdit,
                  source: PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
              }
    );

    const snapshotHasUnpublishedDraft =
        matchingSnapshot !== null &&
        matchingSnapshot.canEdit &&
        matchingSnapshot.hasUnpublishedDraft === true;

    const snapshotProvidesDraftStatus =
        matchingSnapshot !== null &&
        matchingSnapshot.canEdit &&
        isBoolean(matchingSnapshot.hasUnpublishedDraft);

    const [saveStatus, setSaveStatus] = useState<SaveStatus>(
        SAVE_STATUS_ENUM.IDLE
    );

    const [dirty, setDirty] = useState(false);
    const [editMode, setEditMode] = useState(false);
    const [loadedSnapshotKey, setLoadedSnapshotKey] = useState(snapshotKey);

    const [hasUnpublishedDraft, setHasUnpublishedDraft] = useState(
        snapshotHasUnpublishedDraft
    );

    const draftCheckKeyRef = useRef<string | null>(null);
    const publishedRef = useRef<Map<string, Data> | null>(matchingMap ?? null);

    const draftRef = useRef<Map<string, Data>>(
        matchingMap === null
            ? new Map<string, Data>()
            : new Map<string, Data>(matchingMap)
    );

    const appliedSnapshotRef = useRef<{
        key: string;
        map: Map<string, Data>;
    } | null>(
        matchingMap === null ? null : { key: snapshotKey, map: matchingMap }
    );

    if (
        snapshotKey !== "" &&
        snapshotKey !== loadedSnapshotKey &&
        matchingSnapshot !== null &&
        matchingMap !== null
    ) {
        setLoadedSnapshotKey(snapshotKey);
        setLoadState({
            key: loadKey,
            loading: false,
            error: null,
            initialPlaceholders: matchingMap,
            canEdit: matchingSnapshot.canEdit,
            source: PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
        });
        setSaveStatus(SAVE_STATUS_ENUM.IDLE);
        setHasUnpublishedDraft(snapshotHasUnpublishedDraft);
    }

    useEffect(() => {
        if (snapshotKey === "") {
            appliedSnapshotRef.current = null;

            return;
        }

        if (matchingMap === null || loadedSnapshotKey !== snapshotKey) {
            return;
        }

        const applied = appliedSnapshotRef.current;

        if (
            applied !== null &&
            applied.key === snapshotKey &&
            placeholderMapsEqual(applied.map, matchingMap)
        ) {
            return;
        }

        publishedRef.current = matchingMap;
        draftRef.current = new Map<string, Data>(matchingMap);
        appliedSnapshotRef.current = { key: snapshotKey, map: matchingMap };
    }, [loadedSnapshotKey, matchingMap, snapshotKey]);

    const mountedRef = useRef(true);
    const dirtyRef = useRef(new Map<string, Data>());
    const draftLoadEditsRef = useRef<Map<string, Data> | null>(null);
    const selectedIdRef = useRef<string | null>(null);

    const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined
    );

    const saveChainRef = useRef<Promise<unknown>>(Promise.resolve());
    const authExpiredRef = useRef(false);

    const snapshotLoad =
        matchingSnapshot === null || matchingMap === null
            ? EMPTY_LOAD
            : {
                  loading: false,
                  error: null,
                  initialPlaceholders: matchingMap,
                  canEdit: matchingSnapshot.canEdit,
                  source: PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
              };

    const current = loadState.key === loadKey ? loadState : snapshotLoad;

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;
            clearTimeout(timerRef.current);
            timerRef.current = undefined;
        };
    }, []);

    useEffect(() => {
        const shouldSkip = snapshotKey !== "";
        let cancelled = false;

        if (!shouldSkip) {
            if (dirtyRef.current.size === 0) {
                selectedIdRef.current = null;
            }

            clearTimeout(timerRef.current);
            timerRef.current = undefined;
        }

        const load = async () => {
            try {
                const loaded = await loadPublishedPage(
                    fetcher,
                    apiPath,
                    adminPath,
                    pageId
                );

                if (cancelled) {
                    return;
                }

                publishedRef.current = loaded.initialPlaceholders;
                draftRef.current = new Map(loaded.initialPlaceholders);
                setLoadState({
                    key: loadKey,
                    loading: false,
                    error: null,
                    initialPlaceholders: loaded.initialPlaceholders,
                    canEdit: loaded.canEdit,
                    source: PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
                });
                setSaveStatus(SAVE_STATUS_ENUM.IDLE);

                if (mountedRef.current) {
                    setHasUnpublishedDraft(false);
                }
            } catch (error: unknown) {
                if (cancelled) {
                    return;
                }

                setLoadState({
                    key: loadKey,
                    loading: false,
                    error: errorMessage(
                        isError(error) ? error : undefined,
                        "Unable to load page content."
                    ),
                    initialPlaceholders: null,
                    canEdit: false,
                    source: PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
                });
            }
        };

        if (!shouldSkip) {
            void load();
        }

        return () => {
            cancelled = true;
        };
    }, [adminPath, apiPath, fetcher, loadKey, pageId, snapshotKey]);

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

    const refreshCanEdit = useCallback(async () => {
        const existing = sessionCheckRef.current;

        if (existing !== null) {
            await existing;

            return;
        }

        const task = (async () => {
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
                sessionCheckRef.current = null;
            }
        })();

        sessionCheckRef.current = task;
        await task;

        if (sessionCheckRef.current === task) {
            sessionCheckRef.current = null;
        }
    }, [adminPath, fetcher, updateCanEdit]);

    useEffect(() => {
        const onFocus = () => {
            void refreshCanEdit();
        };

        const onVisibilityChange = () => {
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

    const flushSave = useCallback(async () => {
        clearTimeout(timerRef.current);
        timerRef.current = undefined;

        const restore = (placeholderId: string, data: Data) => {
            if (!dirtyRef.current.has(placeholderId)) {
                dirtyRef.current.set(placeholderId, data);
                setDirty(true);
            }
        };

        const run = async () => {
            if (dirtyRef.current.size === 0) {
                return;
            }

            if (mountedRef.current) {
                setSaveStatus(SAVE_STATUS_ENUM.SAVING);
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
                    onSaved: (placeholderId, data) => {
                        draftRef.current.set(placeholderId, data);
                    },
                });
                await drain();
            };

            await drain();

            if (authExpiredRef.current) {
                authExpiredRef.current = false;
                updateCanEdit(true);
            }

            if (mountedRef.current) {
                setSaveStatus(SAVE_STATUS_ENUM.SAVED);
                setDirty(false);
                setHasUnpublishedDraft(
                    !placeholderMapsEqual(
                        draftRef.current,
                        publishedRef.current ?? new Map()
                    )
                );
            }
        };

        const previous = saveChainRef.current.catch(() => false);
        const task = previous.then(run);
        saveChainRef.current = task.catch(() => false);

        try {
            await task;
        } catch (error: unknown) {
            if (mountedRef.current) {
                setSaveStatus(SAVE_STATUS_ENUM.ERROR);
            }

            throw error;
        }
    }, [apiPath, fetcher, pageId, updateCanEdit]);

    const { blocker, onDirtyChange, registerFlush } = options;
    useEffect(() => {
        onDirtyChange?.(dirty);
    }, [dirty, onDirtyChange]);

    useEffect(() => {
        const dirtyEntries = dirtyRef.current;
        registerFlush?.(flushSave);

        return () => {
            registerFlush?.(null);

            if (dirtyEntries.size > 0) {
                void flushSave().catch(() => false);
            }
        };
    }, [flushSave, registerFlush]);

    const blockNavigation = useCallback(async () => {
        if (dirtyRef.current.size === 0) {
            return true;
        }

        if (blocker !== undefined) {
            return await blocker();
        }

        await flushSave();

        return true;
    }, [blocker, flushSave]);

    const activeEditMode = editMode && current.canEdit;
    useEffect(() => {
        const ready =
            loadState.key === loadKey &&
            !loadState.loading &&
            loadState.error === null;

        let cancelled = false;

        const loadDraft = async () => {
            const localEdits = new Map(dirtyRef.current);
            draftLoadEditsRef.current = localEdits;

            try {
                const serverDraft = await loadDraftPage(
                    fetcher,
                    apiPath,
                    pageId
                );

                if (draftLoadEditsRef.current === localEdits) {
                    draftLoadEditsRef.current = null;
                }

                if (cancelled) {
                    return;
                }

                const nextDraft = new Map(serverDraft);
                const nextPlaceholders = new Map(serverDraft);

                for (const [id, data] of localEdits) {
                    nextPlaceholders.set(id, data);

                    if (!dirtyRef.current.has(id)) {
                        nextDraft.set(id, data);
                    }
                }

                draftRef.current = nextDraft;
                setLoadState((previous) =>
                    previous.key === loadKey
                        ? {
                              ...previous,
                              initialPlaceholders: nextPlaceholders,
                              source: PAGE_LOAD_SOURCE_ENUM.DRAFT,
                          }
                        : previous
                );

                if (localEdits.size === 0) {
                    setSaveStatus(SAVE_STATUS_ENUM.IDLE);
                }

                if (mountedRef.current) {
                    setHasUnpublishedDraft(
                        !placeholderMapsEqual(
                            nextDraft,
                            publishedRef.current ?? new Map()
                        )
                    );
                }
            } catch (error: unknown) {
                if (draftLoadEditsRef.current === localEdits) {
                    draftLoadEditsRef.current = null;
                }

                if (cancelled) {
                    return;
                }

                const message = errorMessage(
                    isError(error) ? error : undefined,
                    "Unable to load draft content."
                );

                setSaveStatus(SAVE_STATUS_ENUM.ERROR);
                setLoadState((previous) =>
                    previous.key === loadKey
                        ? { ...previous, error: message }
                        : previous
                );
            }
        };

        const checkDraftStatus = async () => {
            try {
                const draft = await loadDraftPage(fetcher, apiPath, pageId);

                if (cancelled) {
                    return;
                }

                if (mountedRef.current) {
                    setHasUnpublishedDraft(
                        !placeholderMapsEqual(
                            draft,
                            publishedRef.current ?? new Map()
                        )
                    );
                }
            } catch {
                draftCheckKeyRef.current = null;
            }
        };

        const restorePublished = () => {
            if (cancelled) {
                return;
            }

            draftCheckKeyRef.current = loadKey;
            dirtyRef.current.clear();
            setLoadState((previous) =>
                previous.key === loadKey
                    ? {
                          ...previous,
                          loading: false,
                          error: null,
                          initialPlaceholders: new Map(
                              publishedRef.current ?? new Map()
                          ),
                          source: PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
                      }
                    : previous
            );

            if (mountedRef.current) {
                setDirty(false);
                setSaveStatus(SAVE_STATUS_ENUM.ERROR);
                setHasUnpublishedDraft(
                    !placeholderMapsEqual(
                        draftRef.current,
                        publishedRef.current ?? new Map()
                    )
                );
            }
        };

        const reloadPublished = async () => {
            try {
                await flushSave();
            } catch {
                restorePublished();

                return;
            }

            try {
                const placeholders = await loadPublishedPlaceholders(
                    fetcher,
                    apiPath,
                    pageId
                );

                if (cancelled) {
                    return;
                }

                publishedRef.current = placeholders;
                draftCheckKeyRef.current = loadKey;
                setLoadState((previous) =>
                    previous.key === loadKey
                        ? {
                              ...previous,
                              loading: false,
                              error: null,
                              initialPlaceholders: placeholders,
                              source: PAGE_LOAD_SOURCE_ENUM.PUBLISHED,
                          }
                        : previous
                );
                setSaveStatus(SAVE_STATUS_ENUM.IDLE);

                if (mountedRef.current) {
                    setHasUnpublishedDraft(
                        !placeholderMapsEqual(draftRef.current, placeholders)
                    );
                }
            } catch {
                if (!cancelled) {
                    setSaveStatus(SAVE_STATUS_ENUM.ERROR);
                }
            }
        };

        if (ready && !current.canEdit) {
            draftCheckKeyRef.current = null;
        }

        if (
            ready &&
            activeEditMode &&
            loadState.source === PAGE_LOAD_SOURCE_ENUM.PUBLISHED
        ) {
            void loadDraft();
        }

        if (
            ready &&
            !activeEditMode &&
            loadState.source === PAGE_LOAD_SOURCE_ENUM.DRAFT
        ) {
            void reloadPublished();
        }

        if (
            ready &&
            !activeEditMode &&
            loadState.source === PAGE_LOAD_SOURCE_ENUM.PUBLISHED &&
            current.canEdit &&
            !snapshotProvidesDraftStatus &&
            draftCheckKeyRef.current !== loadKey
        ) {
            draftCheckKeyRef.current = loadKey;
            void checkDraftStatus();
        }

        return () => {
            cancelled = true;
        };
    }, [
        activeEditMode,
        current.canEdit,
        fetcher,
        flushSave,
        apiPath,
        loadKey,
        loadState.error,
        loadState.key,
        loadState.loading,
        loadState.source,
        pageId,
        snapshotProvidesDraftStatus,
    ]);

    const handleEditModeChange = useCallback((value: boolean) => {
        setEditMode(value);
    }, []);

    const handlePlaceholderChange = useCallback<
        NonNullable<RaurusOptions["onPlaceholderChange"]>
    >(
        (data, details) => {
            if (details.reason === PLACEHOLDER_CHANGE_REASON_ENUM.CAPTURE) {
                return;
            }

            draftLoadEditsRef.current?.set(data.placeholder_id, data);
            dirtyRef.current.set(data.placeholder_id, data);
            setDirty(true);

            if (mountedRef.current) {
                setSaveStatus(SAVE_STATUS_ENUM.SAVING);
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

    const handlePublish = useCallback(async () => {
        await flushSave();

        const response = await fetcher(
            `${apiPath}/pages/${encodeURIComponent(pageId)}/publish`,
            {
                method: "POST",
                credentials: "same-origin",
            }
        );

        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                authExpiredRef.current = true;
                updateCanEdit(false);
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

        const result = parsePublishResponse(await parseJson(response));

        if (result.published) {
            publishedRef.current = new Map(result.placeholders);
            draftRef.current = new Map(result.placeholders);
        } else {
            publishedRef.current = new Map(result.placeholders);
        }

        if (mountedRef.current) {
            if (result.published) {
                setSaveStatus(SAVE_STATUS_ENUM.PUBLISHED);
                setDirty(false);
            } else {
                setSaveStatus(SAVE_STATUS_ENUM.IDLE);
            }

            setHasUnpublishedDraft(
                !placeholderMapsEqual(
                    draftRef.current,
                    publishedRef.current ?? new Map()
                )
            );
        }

        return result.published;
    }, [apiPath, fetcher, flushSave, pageId, updateCanEdit]);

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
        pageId,
        locale: options.locale ?? null,
        loading: current.loading,
        error: current.error,
        initialPlaceholders: current.initialPlaceholders,
        canEdit: current.canEdit,
        saveStatus,
        adminPath,
        isDirty: dirty,
        hasUnpublishedDraft,
        flushSave,
        blockNavigation,
        handleEditModeChange,
        handlePlaceholderChange,
        handleSelectedChange,
        handleSave,
        handlePublish,
        resolveImage,
    };
};

import {
    createRaurusTranslator,
    defaultRaurusTranslator,
    RAURUS_MESSAGE_KEYS,
    RAURUS_MESSAGE_KEY_ENUM,
} from "@raurus/shared";
import type { RaurusMessageKey, RaurusTranslator } from "@raurus/shared";
import {
    QueryClient,
    QueryClientProvider,
    queryOptions,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import {
    createContext,
    createElement,
    useContext,
    useEffect,
    useState,
} from "react";
import type { SyntheticEvent } from "react";
import { createRoot } from "react-dom/client";

import type { PageSummary } from "../database/types";
import type { PlaceholderData } from "../placeholders";
import { PLACEHOLDER_TYPE_ENUM } from "../placeholders/constants";
import { isRecord, isString } from "../type-guards";
import {
    ADMIN_BUTTON_VARIANT_ENUM,
    DASHBOARD_QUERY_KEY_PREFIX,
    HISTORY_MODE_ENUM,
} from "./constants";
import type { HistoryMode } from "./constants";

const CopyContext = createContext<RaurusTranslator>(defaultRaurusTranslator);

const useCopy = () => useContext(CopyContext);

const isMessageKey = (value: string): value is RaurusMessageKey =>
    RAURUS_MESSAGE_KEYS.some((key) => key === value);

const readDashboardMessages = (raw: string | undefined) => {
    const messages: Partial<Record<RaurusMessageKey, string>> = {};

    if (raw === undefined) {
        return messages;
    }

    try {
        const parsed: unknown = JSON.parse(raw);

        if (!isRecord(parsed)) {
            return messages;
        }

        for (const [key, value] of Object.entries(parsed)) {
            if (isMessageKey(key) && isString(value)) {
                messages[key] = value;
            }
        }
    } catch {
        return messages;
    }

    return messages;
};

interface DashboardPagesResponse {
    pages: PageSummary[];
}

interface DashboardPlaceholdersResponse {
    pageId: string;
    placeholders: PlaceholderData[];
}

interface FetchJsonOptions {
    method?: string;
    body?: string;
    signal?: AbortSignal;
}

class HttpError extends Error {
    readonly status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "HttpError";
        this.status = status;
    }
}

interface ErrorBody {
    error: { message: string };
}

const hasErrorMessageBody = (body: unknown): body is ErrorBody => {
    if (typeof body !== "object" || body === null) {
        return false;
    }

    if (!("error" in body)) {
        return false;
    }

    const { error } = body;

    return (
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
    );
};

const fetchJson = async <T,>(
    path: string,
    url: string,
    options: FetchJsonOptions = {}
) => {
    const requestInit: RequestInit = {
        credentials: "same-origin",
    };

    if (options.method !== undefined) {
        requestInit.method = options.method;
    }

    if (options.signal !== undefined) {
        requestInit.signal = options.signal;
    }

    if (options.body !== undefined) {
        requestInit.body = options.body;
        requestInit.headers = { "content-type": "application/json" };
    }

    const response = await fetch(url, requestInit);

    if (response.status === 401) {
        const next = `${window.location.pathname}${window.location.search}`;
        window.location.assign(
            `${path}/login?next=${encodeURIComponent(next)}`
        );
    }

    if (!response.ok) {
        const fallbackMessage = `Request failed (${response.status}).`;
        let message = fallbackMessage;

        try {
            const body: unknown = await response.json();

            if (hasErrorMessageBody(body)) {
                const { message: errorMessage } = body.error;
                message = errorMessage;
            }
        } catch {
            message = fallbackMessage;
        }

        throw new HttpError(message, response.status);
    }

    const data: unknown = await response.json();

    // SAFETY: dashboard API responses are produced by this package's admin handler with the generic response T requested by the caller.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- dashboard API responses are owned by this package and structurally typed by callers
    return data as T;
};

const pagesUrl = (path: string) => `${path}/dashboard/api/pages`;

const placeholdersUrl = (path: string, pageId: string) =>
    `${pagesUrl(path)}/${encodeURIComponent(pageId)}/placeholders`;

const placeholderUrl = (path: string, pageId: string, placeholderId: string) =>
    `${placeholdersUrl(path, pageId)}/${encodeURIComponent(placeholderId)}`;

const dashboardQueryKey = (path: string) =>
    [DASHBOARD_QUERY_KEY_PREFIX, path] as const;

const pagesQueryOptions = (path: string) =>
    queryOptions({
        queryKey: [...dashboardQueryKey(path), "pages"] as const,
        queryFn: async ({ signal }) =>
            await fetchJson<DashboardPagesResponse>(path, pagesUrl(path), {
                signal,
            }),
    });

const placeholdersQueryOptions = (path: string, pageId: string | null) =>
    queryOptions({
        queryKey: [...dashboardQueryKey(path), "placeholders", pageId] as const,
        queryFn: async ({ signal }) => {
            if (pageId === null) {
                throw new Error("No page selected.");
            }

            return await fetchJson<DashboardPlaceholdersResponse>(
                path,
                placeholdersUrl(path, pageId),
                {
                    signal,
                }
            );
        },
        enabled: pageId !== null,
    });

const savePlaceholder = async (
    path: string,
    pageId: string,
    data: PlaceholderData
) =>
    await fetchJson<PlaceholderData>(
        path,
        placeholderUrl(path, pageId, data.placeholder_id),
        {
            method: "PUT",
            body: JSON.stringify(data),
        }
    );

const readUrlState = () => {
    if (typeof window === "undefined") {
        return { page: null, q: "" };
    }

    const params = new URLSearchParams(window.location.search);

    return { page: params.get("page"), q: params.get("q") ?? "" };
};

const useDashboardUrlState = () => {
    const [urlState, setUrlState] = useState(readUrlState);

    useEffect(() => {
        const handlePopState = () => {
            setUrlState(readUrlState());
        };

        window.addEventListener("popstate", handlePopState);

        return () => {
            window.removeEventListener("popstate", handlePopState);
        };
    }, []);

    const updateUrl = (
        patch: { page?: string | null; q?: string },
        mode: HistoryMode
    ) => {
        const params = new URLSearchParams(window.location.search);

        if (patch.page !== undefined) {
            if (patch.page === null) {
                params.delete("page");
            } else {
                params.set("page", patch.page);
            }
        }

        if (patch.q !== undefined) {
            if (patch.q.length === 0) {
                params.delete("q");
            } else {
                params.set("q", patch.q);
            }
        }

        const query = params.toString();
        const nextUrl = `${window.location.pathname}${query.length > 0 ? `?${query}` : ""}${window.location.hash}`;

        if (mode === HISTORY_MODE_ENUM.PUSH) {
            window.history.pushState(null, "", nextUrl);
        } else {
            window.history.replaceState(null, "", nextUrl);
        }

        setUrlState(readUrlState());
    };

    return { ...urlState, updateUrl };
};

const dashboardHref = (path: string, pageId: string | null, search: string) => {
    const params = new URLSearchParams();

    if (pageId !== null) {
        params.set("page", pageId);
    }

    if (search.length > 0) {
        params.set("q", search);
    }

    const query = params.toString();

    return `${path}/dashboard${query.length > 0 ? `?${query}` : ""}`;
};

const placeholderTypeLabel = (type: string, t: RaurusTranslator) => {
    if (type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_TYPE_TEXT);
    }

    if (type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_TYPE_IMAGE);
    }

    if (type === PLACEHOLDER_TYPE_ENUM.LINK) {
        return t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_TYPE_LINK);
    }

    return type;
};

const summarizePlaceholder = (data: PlaceholderData, t: RaurusTranslator) => {
    if (data.type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        const text = data.content
            .replaceAll(/<[^>]*>/gu, " ")
            .replaceAll(/\s+/gu, " ")
            .trim();

        return text.length === 0
            ? t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_EMPTY_TEXT)
            : text;
    }

    if (data.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return data.url.length === 0
            ? t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_NO_IMAGE)
            : data.url;
    }

    return `${data.text} → ${data.link}`;
};

interface PlaceholderDraft {
    content: string;
    url: string;
    alt: string;
    text: string;
    link: string;
}

const initialDraft = (data: PlaceholderData) => ({
    content: data.type === PLACEHOLDER_TYPE_ENUM.TEXT ? data.content : "",
    url: data.type === PLACEHOLDER_TYPE_ENUM.IMAGE ? data.url : "",
    alt: data.type === PLACEHOLDER_TYPE_ENUM.IMAGE ? data.alt : "",
    text: data.type === PLACEHOLDER_TYPE_ENUM.LINK ? data.text : "",
    link: data.type === PLACEHOLDER_TYPE_ENUM.LINK ? data.link : "",
});

const draftToPlaceholder = (
    placeholderId: string,
    type: PlaceholderData["type"],
    draft: PlaceholderDraft
) => {
    if (type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return {
            placeholder_id: placeholderId,
            type: PLACEHOLDER_TYPE_ENUM.TEXT,
            content: draft.content,
        };
    }

    if (type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return {
            placeholder_id: placeholderId,
            type: PLACEHOLDER_TYPE_ENUM.IMAGE,
            url: draft.url,
            alt: draft.alt,
        };
    }

    return {
        placeholder_id: placeholderId,
        type: PLACEHOLDER_TYPE_ENUM.LINK,
        text: draft.text,
        link: draft.link,
    };
};

const PlaceholderPreviewImage = ({ url, alt }: { url: string; alt: string }) =>
    createElement("img", {
        className: "placeholder-preview",
        src: url,
        alt,
    });

const PlaceholderCard = ({
    path,
    pageId,
    placeholder,
}: {
    path: string;
    pageId: string;
    placeholder: PlaceholderData;
}) => {
    const t = useCopy();
    const queryClient = useQueryClient();
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(() => initialDraft(placeholder));

    const mutation = useMutation({
        mutationFn: async (data: PlaceholderData) =>
            await savePlaceholder(path, pageId, data),
        onSuccess: (saved) => {
            queryClient.setQueryData(
                placeholdersQueryOptions(path, pageId).queryKey,
                (current) =>
                    current === undefined
                        ? current
                        : {
                              ...current,
                              placeholders: current.placeholders.map((item) =>
                                  item.placeholder_id === saved.placeholder_id
                                      ? saved
                                      : item
                              ),
                          }
            );
            setEditing(false);
            void queryClient.invalidateQueries({
                queryKey: pagesQueryOptions(path).queryKey,
            });
        },
    });

    const beginEditing = () => {
        mutation.reset();
        setDraft(initialDraft(placeholder));
        setEditing(true);
    };

    const cancelEditing = () => {
        mutation.reset();
        setDraft(initialDraft(placeholder));
        setEditing(false);
    };

    const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
        event.preventDefault();
        mutation.mutate(
            draftToPlaceholder(
                placeholder.placeholder_id,
                placeholder.type,
                draft
            )
        );
    };

    return (
        <li className="placeholder">
            <div className="placeholder-header">
                <span className="placeholder-id">
                    {placeholder.placeholder_id}
                </span>
                <span className="badge" data-type={placeholder.type}>
                    {placeholderTypeLabel(placeholder.type, t)}
                </span>
                {editing ? null : (
                    <button
                        className={`${ADMIN_BUTTON_VARIANT_ENUM.SECONDARY} placeholder-edit-button`}
                        type="button"
                        onClick={beginEditing}
                        aria-label={t(
                            RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_EDIT_PLACEHOLDER_ARIA,
                            { id: placeholder.placeholder_id }
                        )}
                    >
                        {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_EDIT)}
                    </button>
                )}
            </div>
            {editing ? (
                <form
                    className="stack placeholder-form"
                    onSubmit={handleSubmit}
                >
                    {placeholder.type === PLACEHOLDER_TYPE_ENUM.TEXT ? (
                        <label>
                            {t(
                                RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_FORM_CONTENT_HTML
                            )}
                            <textarea
                                value={draft.content}
                                onChange={(event) => {
                                    setDraft((current) => ({
                                        ...current,
                                        content: event.target.value,
                                    }));
                                }}
                                rows={4}
                            />
                        </label>
                    ) : null}
                    {placeholder.type === PLACEHOLDER_TYPE_ENUM.IMAGE ? (
                        <>
                            <label>
                                {t(
                                    RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_FORM_IMAGE_URL
                                )}
                                <input
                                    type="text"
                                    value={draft.url}
                                    onChange={(event) => {
                                        setDraft((current) => ({
                                            ...current,
                                            url: event.target.value,
                                        }));
                                    }}
                                />
                            </label>
                            <label>
                                {t(
                                    RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_FORM_ALT_TEXT
                                )}
                                <input
                                    type="text"
                                    value={draft.alt}
                                    onChange={(event) => {
                                        setDraft((current) => ({
                                            ...current,
                                            alt: event.target.value,
                                        }));
                                    }}
                                />
                            </label>
                            {draft.url.trim().length === 0 ? null : (
                                <PlaceholderPreviewImage
                                    url={draft.url}
                                    alt={draft.alt}
                                />
                            )}
                        </>
                    ) : null}
                    {placeholder.type === PLACEHOLDER_TYPE_ENUM.LINK ? (
                        <>
                            <label>
                                {t(
                                    RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_FORM_LINK_TEXT
                                )}
                                <input
                                    type="text"
                                    value={draft.text}
                                    onChange={(event) => {
                                        setDraft((current) => ({
                                            ...current,
                                            text: event.target.value,
                                        }));
                                    }}
                                />
                            </label>
                            <label>
                                {t(
                                    RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_FORM_LINK_URL
                                )}
                                <input
                                    type="text"
                                    value={draft.link}
                                    onChange={(event) => {
                                        setDraft((current) => ({
                                            ...current,
                                            link: event.target.value,
                                        }));
                                    }}
                                />
                            </label>
                        </>
                    ) : null}
                    {mutation.isError ? (
                        <p className="alert" role="alert">
                            {mutation.error instanceof Error
                                ? mutation.error.message
                                : t(
                                      RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SAVE_FAILED
                                  )}
                        </p>
                    ) : null}
                    <div className="placeholder-form-actions">
                        <button
                            className={ADMIN_BUTTON_VARIANT_ENUM.PRIMARY}
                            type="submit"
                            disabled={mutation.isPending}
                        >
                            {mutation.isPending
                                ? t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SAVING)
                                : t(
                                      RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SAVE_CHANGES
                                  )}
                        </button>
                        <button
                            className={ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}
                            type="button"
                            onClick={cancelEditing}
                            disabled={mutation.isPending}
                        >
                            {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_CANCEL)}
                        </button>
                    </div>
                </form>
            ) : (
                <p className="placeholder-content">
                    {summarizePlaceholder(placeholder, t)}
                </p>
            )}
        </li>
    );
};

const PagesNavContent = ({
    isPending,
    isError,
    pages,
    path,
    search,
    selectedPageId,
    onSelectPage,
}: {
    isPending: boolean;
    isError: boolean;
    pages: readonly PageSummary[];
    path: string;
    search: string;
    selectedPageId: string | null;
    onSelectPage: (pageId: string) => void;
}) => {
    const t = useCopy();

    if (isPending) {
        return (
            <p className="empty">
                {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PAGES_LOADING)}
            </p>
        );
    }

    if (isError) {
        return (
            <p className="empty">
                {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PAGES_ERROR)}
            </p>
        );
    }

    if (pages.length === 0) {
        return (
            <p className="empty">
                {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PAGES_EMPTY)}
            </p>
        );
    }

    return (
        <ul className="page-list">
            {pages.map((item) => (
                <li key={item.pageId}>
                    <a
                        href={dashboardHref(path, item.pageId, search)}
                        aria-current={
                            item.pageId === selectedPageId ? "page" : undefined
                        }
                        onClick={(event) => {
                            if (
                                event.metaKey ||
                                event.ctrlKey ||
                                event.shiftKey ||
                                event.altKey ||
                                event.button !== 0
                            ) {
                                return;
                            }

                            event.preventDefault();
                            onSelectPage(item.pageId);
                        }}
                    >
                        <span className="page-id">{item.pageId}</span>
                        <span
                            className="count"
                            aria-label={t(
                                RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_COUNT_ARIA,
                                { count: item.placeholderCount }
                            )}
                            title={t(
                                RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_COUNT_TITLE
                            )}
                        >
                            {item.placeholderCount}
                        </span>
                    </a>
                </li>
            ))}
        </ul>
    );
};

const PlaceholderResults = ({
    pagesError,
    refetchPages,
    placeholdersError,
    refetchPlaceholders,
    isPending,
    placeholders,
    filteredPlaceholders,
    selectedPage,
    selectedPageId,
    path,
}: {
    pagesError: unknown;
    refetchPages: () => void;
    placeholdersError: unknown;
    refetchPlaceholders: () => void;
    isPending: boolean;
    placeholders: readonly PlaceholderData[];
    filteredPlaceholders: readonly PlaceholderData[];
    selectedPage: PageSummary | null;
    selectedPageId: string | null;
    path: string;
}) => {
    const t = useCopy();

    if (pagesError !== null) {
        const message =
            pagesError instanceof Error
                ? pagesError.message
                : t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_TRY_AGAIN);

        return (
            <div className="empty-state">
                <p className="empty-title">
                    {t(
                        RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_DASHBOARD_LOAD_ERROR_TITLE
                    )}
                </p>
                <p className="empty">{message}</p>
                <button
                    className={ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}
                    type="button"
                    onClick={refetchPages}
                >
                    {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_RETRY)}
                </button>
            </div>
        );
    }

    if (placeholdersError !== null) {
        const message =
            placeholdersError instanceof Error
                ? placeholdersError.message
                : t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_TRY_AGAIN);

        return (
            <div className="empty-state">
                <p className="empty-title">
                    {t(
                        RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_LOAD_ERROR_TITLE
                    )}
                </p>
                <p className="empty">{message}</p>
                <button
                    className={ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}
                    type="button"
                    onClick={refetchPlaceholders}
                >
                    {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_RETRY)}
                </button>
            </div>
        );
    }

    if (isPending && selectedPageId !== null) {
        return (
            <p className="empty">
                {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_LOADING)}
            </p>
        );
    }

    if (placeholders.length === 0) {
        return (
            <div className="empty-state">
                <p className="empty-title">
                    {selectedPage === null
                        ? t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_EMPTY_TITLE)
                        : t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_EMPTY_PAGE_TITLE)}
                </p>
                <p className="empty">
                    {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_EMPTY_DESCRIPTION)}
                </p>
            </div>
        );
    }

    if (filteredPlaceholders.length === 0) {
        return (
            <div className="empty-state">
                <p className="empty-title">
                    {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_NO_MATCH_TITLE)}
                </p>
                <p className="empty">
                    {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_NO_MATCH_DESCRIPTION)}
                </p>
            </div>
        );
    }

    if (selectedPageId === null) {
        return null;
    }

    return (
        <ul className="placeholder-list">
            {filteredPlaceholders.map((placeholder) => (
                <PlaceholderCard
                    key={placeholder.placeholder_id}
                    path={path}
                    pageId={selectedPageId}
                    placeholder={placeholder}
                />
            ))}
        </ul>
    );
};

const Dashboard = ({
    path,
    email,
    viewSiteHref,
}: {
    path: string;
    email: string;
    viewSiteHref: string;
}) => {
    const t = useCopy();
    const { page, q, updateUrl } = useDashboardUrlState();
    const pagesQuery = useQuery(pagesQueryOptions(path));
    const pages = pagesQuery.data?.pages ?? [];

    const selectedPageId =
        page !== null && pages.some((item) => item.pageId === page)
            ? page
            : (pages[0]?.pageId ?? null);

    const selectedPage =
        selectedPageId === null
            ? null
            : (pages.find((item) => item.pageId === selectedPageId) ?? null);

    const placeholdersQuery = useQuery(
        placeholdersQueryOptions(path, selectedPageId)
    );

    const placeholders = placeholdersQuery.data?.placeholders ?? [];
    const search = q.trim().toLowerCase();

    const filteredPlaceholders =
        search.length === 0
            ? placeholders
            : placeholders.filter((item) =>
                  item.placeholder_id.toLowerCase().includes(search)
              );

    const totalPlaceholders = pages.reduce(
        (total, item) => total + item.placeholderCount,
        0
    );

    return (
        <div className="admin-shell">
            <aside className="admin-sidebar">
                <a
                    className="brand"
                    href={path}
                    aria-label={t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_BRAND_ARIA)}
                >
                    <span className="brand-mark" aria-hidden="true">
                        R
                    </span>
                    <span className="brand-name">Raurus</span>
                </a>
                <nav
                    className="pages"
                    aria-label={t(
                        RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PAGES_NAV_ARIA
                    )}
                >
                    <p className="nav-label">
                        {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PAGES_LABEL)}
                    </p>
                    <PagesNavContent
                        isPending={pagesQuery.isPending}
                        isError={pagesQuery.isError}
                        pages={pages}
                        path={path}
                        search={q}
                        selectedPageId={selectedPageId}
                        onSelectPage={(pageId) => {
                            updateUrl({ page: pageId }, HISTORY_MODE_ENUM.PUSH);
                        }}
                    />
                </nav>
                <div className="sidebar-footer">
                    <span className="account-email" title={email}>
                        {email}
                    </span>
                    <form method="post" action={`${path}/logout`}>
                        <button
                            className={ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}
                            type="submit"
                        >
                            {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_LOGOUT)}
                        </button>
                    </form>
                </div>
            </aside>
            <div className="admin-content">
                <header className="admin-header">
                    <div>
                        <p className="eyebrow">
                            {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_EYEBROW)}
                        </p>
                        <h1>
                            {selectedPage === null
                                ? t(
                                      RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SAVED_PLACEHOLDERS
                                  )
                                : selectedPage.pageId}
                        </h1>
                        <p className="muted dashboard-subtitle">
                            {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SUBTITLE, {
                                email,
                            })}
                        </p>
                    </div>
                    <div className="topnav">
                        {createElement(
                            "a",
                            {
                                className: `button ${ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}`,
                                href: viewSiteHref,
                            },
                            t(RAURUS_MESSAGE_KEY_ENUM.ADMIN_VIEW_SITE)
                        )}
                    </div>
                </header>
                <section
                    className="dashboard-grid"
                    aria-label={t(
                        RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_OVERVIEW_ARIA
                    )}
                >
                    <article className="stat">
                        <p className="stat-label">
                            {t(
                                RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_OVERVIEW_PAGES
                            )}
                        </p>
                        <p className="stat-value">{pages.length}</p>
                    </article>
                    <article className="stat">
                        <p className="stat-label">
                            {t(
                                RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_OVERVIEW_SAVED_PLACEHOLDERS
                            )}
                        </p>
                        <p className="stat-value">
                            {selectedPage === null
                                ? totalPlaceholders
                                : selectedPage.placeholderCount}
                        </p>
                    </article>
                    <article className="stat">
                        <p className="stat-label">
                            {t(
                                RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_OVERVIEW_SELECTED_PAGE
                            )}
                        </p>
                        <p className="stat-value stat-value-small">
                            {selectedPageId ?? "—"}
                        </p>
                    </article>
                </section>
                <section
                    className="placeholder-section"
                    aria-labelledby="placeholders-heading"
                >
                    <div className="section-heading">
                        <h2 id="placeholders-heading">
                            {selectedPage === null
                                ? t(
                                      RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SAVED_PLACEHOLDERS
                                  )
                                : t(
                                      RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SELECTED_PLACEHOLDERS_HEADING,
                                      { pageId: selectedPage.pageId }
                                  )}
                        </h2>
                        <span
                            className="section-count"
                            aria-label={t(
                                RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_COUNT_ARIA,
                                { count: filteredPlaceholders.length }
                            )}
                        >
                            {filteredPlaceholders.length}
                        </span>
                    </div>
                    <form
                        className="placeholder-search"
                        aria-label={t(
                            RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_PLACEHOLDER_SEARCH_ARIA
                        )}
                        onSubmit={(event) => {
                            event.preventDefault();
                        }}
                    >
                        <label>
                            {t(RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SEARCH_LABEL)}
                            <input
                                type="search"
                                value={q}
                                placeholder={t(
                                    RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SEARCH_PLACEHOLDER
                                )}
                                onChange={(event) => {
                                    updateUrl(
                                        { q: event.target.value },
                                        HISTORY_MODE_ENUM.REPLACE
                                    );
                                }}
                            />
                        </label>
                    </form>
                    <PlaceholderResults
                        pagesError={
                            pagesQuery.isError ? pagesQuery.error : null
                        }
                        refetchPages={() => {
                            void pagesQuery.refetch();
                        }}
                        placeholdersError={
                            placeholdersQuery.isError
                                ? placeholdersQuery.error
                                : null
                        }
                        refetchPlaceholders={() => {
                            void placeholdersQuery.refetch();
                        }}
                        isPending={placeholdersQuery.isPending}
                        placeholders={placeholders}
                        filteredPlaceholders={filteredPlaceholders}
                        selectedPage={selectedPage}
                        selectedPageId={selectedPageId}
                        path={path}
                    />
                </section>
            </div>
        </div>
    );
};

const rootElement = document.querySelector("#raurus-dashboard-root");

if (rootElement instanceof HTMLElement) {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: {
                retry: false,
            },
            mutations: {
                retry: false,
            },
        },
    });

    const translator = createRaurusTranslator(
        readDashboardMessages(rootElement.dataset["raurusMessages"])
    );

    createRoot(rootElement).render(
        <QueryClientProvider client={queryClient}>
            <CopyContext.Provider value={translator}>
                <Dashboard
                    path={rootElement.dataset["adminPath"] ?? "/_raurus"}
                    email={rootElement.dataset["email"] ?? ""}
                    viewSiteHref={rootElement.dataset["viewSiteHref"] ?? "/"}
                />
            </CopyContext.Provider>
        </QueryClientProvider>
    );
}

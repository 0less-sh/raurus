import {
    QueryClient,
    QueryClientProvider,
    queryOptions,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import { createElement, useEffect, useState } from "react";
import type { SyntheticEvent } from "react";
import { createRoot } from "react-dom/client";

import type { PageSummary } from "../database/types";
import type { PlaceholderData } from "../placeholders";
import { PLACEHOLDER_TYPE_ENUM } from "../placeholders/constants";
import {
    ADMIN_BUTTON_VARIANT_ENUM,
    ADMIN_THEME_ATTRIBUTE,
    ADMIN_THEME_ENUM,
    ADMIN_THEME_STORAGE_KEY,
    ADMIN_THEMES,
    DASHBOARD_QUERY_KEY_PREFIX,
    HISTORY_MODE_ENUM,
} from "./constants";
import type { AdminTheme, HistoryMode } from "./constants";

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

const placeholderTypeLabel = (type: string) => {
    if (type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return "Text";
    }

    if (type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return "Image";
    }

    if (type === PLACEHOLDER_TYPE_ENUM.LINK) {
        return "Link";
    }

    return type;
};

const summarizePlaceholder = (data: PlaceholderData) => {
    if (data.type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        const text = data.content
            .replaceAll(/<[^>]*>/gu, " ")
            .replaceAll(/\s+/gu, " ")
            .trim();

        return text.length === 0 ? "(empty)" : text;
    }

    if (data.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return data.url.length === 0 ? "(no image)" : data.url;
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

const ThemeIcon = ({ theme }: { theme: AdminTheme }) =>
    theme === ADMIN_THEME_ENUM.DARK ? (
        <svg
            aria-hidden="true"
            data-raurus-theme-icon="moon"
            fill="none"
            focusable="false"
            height="15"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="15"
        >
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
        </svg>
    ) : (
        <svg
            aria-hidden="true"
            data-raurus-theme-icon="sun"
            fill="none"
            focusable="false"
            height="15"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="15"
        >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2" />
            <path d="M12 20v2" />
            <path d="m4.93 4.93 1.41 1.41" />
            <path d="m17.66 17.66 1.41 1.41" />
            <path d="M2 12h2" />
            <path d="M20 12h2" />
            <path d="m6.34 17.66-1.41 1.41" />
            <path d="m19.07 4.93-1.41 1.41" />
        </svg>
    );

const isAdminTheme = (value: string | null): value is AdminTheme =>
    ADMIN_THEMES.some((theme) => theme === value);

const toggleAdminTheme = (theme: AdminTheme) =>
    theme === ADMIN_THEME_ENUM.DARK
        ? ADMIN_THEME_ENUM.LIGHT
        : ADMIN_THEME_ENUM.DARK;

const getDocumentAdminTheme = (doc: Document) =>
    doc.documentElement.getAttribute(ADMIN_THEME_ATTRIBUTE) ===
    ADMIN_THEME_ENUM.DARK
        ? ADMIN_THEME_ENUM.DARK
        : ADMIN_THEME_ENUM.LIGHT;

const applyDocumentAdminTheme = (doc: Document, theme: AdminTheme) => {
    doc.documentElement.setAttribute(ADMIN_THEME_ATTRIBUTE, theme);
};

const readStoredAdminTheme = (view: Window | null) => {
    if (view === null) {
        return null;
    }

    try {
        const stored = view.localStorage.getItem(ADMIN_THEME_STORAGE_KEY);

        return isAdminTheme(stored) ? stored : null;
    } catch {
        return null;
    }
};

const writeStoredAdminTheme = (view: Window | null, theme: AdminTheme) => {
    if (view === null) {
        return;
    }

    try {
        view.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, theme);
    } catch (error: unknown) {
        if (!(error instanceof DOMException)) {
            throw error;
        }
    }
};

const getStoredWindowTheme = () => {
    const storedTheme = readStoredAdminTheme(window);

    if (storedTheme !== null) {
        applyDocumentAdminTheme(document, storedTheme);
    }
};

const useDashboardTheme = () => {
    const [theme, setTheme] = useState(() => getDocumentAdminTheme(document));

    useEffect(() => {
        const handleStorage = (event: StorageEvent) => {
            const nextTheme = event.newValue;

            if (
                event.key !== ADMIN_THEME_STORAGE_KEY ||
                !isAdminTheme(nextTheme)
            ) {
                return;
            }

            applyDocumentAdminTheme(document, nextTheme);
            setTheme(nextTheme);
        };

        window.addEventListener("storage", handleStorage);

        return () => {
            window.removeEventListener("storage", handleStorage);
        };
    }, []);

    const toggle = () => {
        const nextTheme = toggleAdminTheme(theme);

        applyDocumentAdminTheme(document, nextTheme);
        writeStoredAdminTheme(window, nextTheme);
        setTheme(nextTheme);
    };

    return { theme, toggle };
};

const ThemeToggleButton = ({
    theme,
    onToggle,
}: {
    theme: AdminTheme;
    onToggle: () => void;
}) => {
    const darkTheme = theme === ADMIN_THEME_ENUM.DARK;
    const action = darkTheme ? "Switch to light theme" : "Switch to dark theme";
    const label = darkTheme ? "Dark" : "Light";

    return (
        <button
            aria-label={`Theme mode: ${label}. ${action}`}
            className={`${ADMIN_BUTTON_VARIANT_ENUM.SECONDARY} theme-toggle`}
            data-raurus-dashboard-theme-toggle=""
            type="button"
            title={action}
            onClick={onToggle}
        >
            <ThemeIcon theme={theme} />
            <span>{`Theme: ${label}`}</span>
        </button>
    );
};

const PlaceholderCard = ({
    path,
    pageId,
    placeholder,
}: {
    path: string;
    pageId: string;
    placeholder: PlaceholderData;
}) => {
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
                    {placeholderTypeLabel(placeholder.type)}
                </span>
                {editing ? null : (
                    <button
                        className={`${ADMIN_BUTTON_VARIANT_ENUM.SECONDARY} placeholder-edit-button`}
                        type="button"
                        onClick={beginEditing}
                        aria-label={`Edit placeholder ${placeholder.placeholder_id}`}
                    >
                        Edit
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
                            Content (HTML)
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
                                Image URL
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
                                Alt text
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
                                Link text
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
                                Link URL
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
                                : "Could not save placeholder."}
                        </p>
                    ) : null}
                    <div className="placeholder-form-actions">
                        <button
                            className={ADMIN_BUTTON_VARIANT_ENUM.PRIMARY}
                            type="submit"
                            disabled={mutation.isPending}
                        >
                            {mutation.isPending ? "Saving…" : "Save changes"}
                        </button>
                        <button
                            className={ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}
                            type="button"
                            onClick={cancelEditing}
                            disabled={mutation.isPending}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            ) : (
                <p className="placeholder-content">
                    {summarizePlaceholder(placeholder)}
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
    if (isPending) {
        return <p className="empty">Loading pages…</p>;
    }

    if (isError) {
        return <p className="empty">Could not load pages.</p>;
    }

    if (pages.length === 0) {
        return (
            <p className="empty">
                No saved content yet — edit this page to override the template.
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
                            aria-label={`${item.placeholderCount} saved placeholders`}
                            title="Saved placeholders"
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
    if (pagesError !== null) {
        const message =
            pagesError instanceof Error ? pagesError.message : "Try again.";

        return (
            <div className="empty-state">
                <p className="empty-title">Could not load the dashboard</p>
                <p className="empty">{message}</p>
                <button
                    className={ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}
                    type="button"
                    onClick={refetchPages}
                >
                    Retry
                </button>
            </div>
        );
    }

    if (placeholdersError !== null) {
        const message =
            placeholdersError instanceof Error
                ? placeholdersError.message
                : "Try again.";

        return (
            <div className="empty-state">
                <p className="empty-title">Could not load placeholders</p>
                <p className="empty">{message}</p>
                <button
                    className={ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}
                    type="button"
                    onClick={refetchPlaceholders}
                >
                    Retry
                </button>
            </div>
        );
    }

    if (isPending && selectedPageId !== null) {
        return <p className="empty">Loading placeholders…</p>;
    }

    if (placeholders.length === 0) {
        return (
            <div className="empty-state">
                <p className="empty-title">
                    {selectedPage === null
                        ? "No saved content yet"
                        : "No saved content on this page"}
                </p>
                <p className="empty">
                    Edit this page in Edit mode to override the template; saved
                    changes appear here. Untouched content stays in your
                    templates.
                </p>
            </div>
        );
    }

    if (filteredPlaceholders.length === 0) {
        return (
            <div className="empty-state">
                <p className="empty-title">No placeholders match this search</p>
                <p className="empty">
                    Try another placeholder ID or clear the search.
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
    const { page, q, updateUrl } = useDashboardUrlState();
    const { theme, toggle } = useDashboardTheme();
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
                <a className="brand" href={path} aria-label="Raurus dashboard">
                    <span className="brand-mark" aria-hidden="true">
                        R
                    </span>
                    <span className="brand-name">Raurus</span>
                </a>
                <nav className="pages" aria-label="Pages">
                    <p className="nav-label">Pages</p>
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
                            Log out
                        </button>
                    </form>
                </div>
            </aside>
            <div className="admin-content">
                <header className="admin-header">
                    <div>
                        <p className="eyebrow">Raurus dashboard</p>
                        <h1>
                            {selectedPage === null
                                ? "Saved placeholders"
                                : selectedPage.pageId}
                        </h1>
                        <p className="muted dashboard-subtitle">
                            Signed in as {email}. Defaults live in code; edits
                            are saved overrides; Publish promotes saved
                            overrides.
                        </p>
                    </div>
                    <div className="topnav">
                        {createElement(
                            "a",
                            {
                                className: `button ${ADMIN_BUTTON_VARIANT_ENUM.SECONDARY}`,
                                href: viewSiteHref,
                            },
                            "View site"
                        )}
                        <ThemeToggleButton theme={theme} onToggle={toggle} />
                    </div>
                </header>
                <section className="dashboard-grid" aria-label="Overview">
                    <article className="stat">
                        <p className="stat-label">Pages</p>
                        <p className="stat-value">{pages.length}</p>
                    </article>
                    <article className="stat">
                        <p className="stat-label">Saved placeholders</p>
                        <p className="stat-value">
                            {selectedPage === null
                                ? totalPlaceholders
                                : selectedPage.placeholderCount}
                        </p>
                    </article>
                    <article className="stat">
                        <p className="stat-label">Selected page</p>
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
                                ? "Saved placeholders"
                                : `Saved placeholders on ${selectedPage.pageId}`}
                        </h2>
                        <span
                            className="section-count"
                            aria-label={`${filteredPlaceholders.length} saved placeholders`}
                        >
                            {filteredPlaceholders.length}
                        </span>
                    </div>
                    <form
                        className="placeholder-search"
                        aria-label="Search placeholders"
                        onSubmit={(event) => {
                            event.preventDefault();
                        }}
                    >
                        <label>
                            Search placeholders by ID
                            <input
                                type="search"
                                value={q}
                                placeholder="Search placeholder ID…"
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
    getStoredWindowTheme();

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

    createRoot(rootElement).render(
        <QueryClientProvider client={queryClient}>
            <Dashboard
                path={rootElement.dataset["adminPath"] ?? "/_raurus"}
                email={rootElement.dataset["email"] ?? ""}
                viewSiteHref={rootElement.dataset["viewSiteHref"] ?? "/"}
            />
        </QueryClientProvider>
    );
}

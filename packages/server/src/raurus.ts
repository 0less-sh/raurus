import { createRaurusAuth } from "./auth/admin";
import type { RaurusAuthOptions } from "./auth/admin";
import { DEFAULT_ADMIN_PATH } from "./auth/constants";
import { RAURUS_OPERATION_ENUM, isWithinBasePath } from "./authorization";
import type { AuthorizeStatus } from "./authorization";
import type { ContentRepository } from "./database/types";
import { normalizePageId } from "./page-id";
import { cloneData, placeholdersEqual } from "./placeholders";
import type { PlaceholderData } from "./placeholders";
import { createRaurusServer } from "./server";
import type { RaurusServerOptions } from "./server";
import { getSetCookieValues } from "./type-guards";

/** Public base URL, or a resolver for per-request origins (e.g. Cloudflare Workers). */
export type RaurusBaseURL = string | ((request: Request) => string);

export interface RaurusOptions
    extends
        Omit<
            RaurusServerOptions,
            | "database"
            | "authorize"
            | "allowAnonymousWrites"
            | "path"
            | "trustedOrigins"
        >,
        Omit<
            RaurusAuthOptions,
            "content" | "database" | "path" | "trustedOrigins" | "baseURL"
        > {
    /** Content repository for Placeholders and asset metadata. */
    content: ContentRepository;
    /** Better Auth database adapter or supported database instance (e.g. D1 binding, `node:sqlite` `DatabaseSync`). */
    authDatabase: RaurusAuthOptions["database"];
    /** Content API URL prefix. Defaults to `/_raurus/api`. */
    path?: string;
    /** Admin URL prefix. Defaults to `/_raurus`. */
    adminPath?: string;
    /** Public base URL, or a resolver for per-request origins. */
    baseURL: RaurusBaseURL;
    /** Additional trusted browser origins for admin and content API requests. */
    trustedOrigins?: readonly string[];
}

export interface RaurusPageSnapshot {
    pageId: string;
    placeholders: PlaceholderData[];
    canEdit: boolean;
    /** Owner-only hint: whether stored Draft rows differ from the Published page. */
    hasUnpublishedDraft: boolean;
    /** Locale resolved by the framework adapter for this snapshot. */
    locale?: string;
}

export interface RaurusPageSnapshotOptions {
    /** Locale resolved by the application i18n runtime. */
    locale?: string;
}

export interface RaurusPageSnapshotError {
    status: AuthorizeStatus;
    message: string;
}

export type RaurusPageSnapshotResult =
    | {
          ok: true;
          snapshot: RaurusPageSnapshot;
          setCookies: string[];
      }
    | {
          ok: false;
          error: RaurusPageSnapshotError;
      };

export interface Raurus {
    /** Handles both content API routes (`path`) and built-in admin routes (`adminPath`). */
    readonly fetch: (request: Request) => Promise<Response>;
    /** Loads a public page snapshot directly from the repository without loopback HTTP. */
    readonly getPageSnapshot: (
        request: Request,
        pageId: string,
        options?: RaurusPageSnapshotOptions
    ) => Promise<RaurusPageSnapshotResult>;
}

const createBackend: (options: RaurusOptions, baseURL: string) => Raurus = (
    options,
    baseURL
) => {
    const authOptions: RaurusAuthOptions = {
        // oxlint-disable-next-line typescript/no-unsafe-assignment
        database: options.authDatabase,
        content: options.content,
        path: options.adminPath ?? DEFAULT_ADMIN_PATH,
        baseURL,
        secret: options.secret,
    };

    if (options.appName !== undefined) {
        authOptions.appName = options.appName;
    }

    if (options.cookiePrefix !== undefined) {
        authOptions.cookiePrefix = options.cookiePrefix;
    }

    if (options.publicDocs !== undefined) {
        authOptions.publicDocs = options.publicDocs;
    }

    if (options.publicReads !== undefined) {
        authOptions.publicReads = options.publicReads;
    }

    if (options.sendResetPassword !== undefined) {
        authOptions.sendResetPassword = options.sendResetPassword;
    }

    if (options.setupToken !== undefined) {
        authOptions.setupToken = options.setupToken;
    }

    if (options.trustedOrigins !== undefined) {
        authOptions.trustedOrigins = options.trustedOrigins;
    }

    if (options.translator !== undefined) {
        authOptions.translator = options.translator;
    }

    if (options.getTranslator !== undefined) {
        authOptions.getTranslator = options.getTranslator;
    }

    if (options.viewSiteHref !== undefined) {
        authOptions.viewSiteHref = options.viewSiteHref;
    }

    if (options.adminLocale !== undefined) {
        authOptions.adminLocale = options.adminLocale;
    }

    const admin = createRaurusAuth(authOptions);

    const serverOptions: RaurusServerOptions = {
        storage: options.storage,
        database: options.content,
        authorize: admin.authorize,
    };

    if (options.path !== undefined) {
        serverOptions.path = options.path;
    }

    if (options.upload !== undefined) {
        serverOptions.upload = options.upload;
    }

    if (options.maxBodyBytes !== undefined) {
        serverOptions.maxBodyBytes = options.maxBodyBytes;
    }

    if (options.docs !== undefined) {
        serverOptions.docs = options.docs;
    }

    if (options.trustedOrigins !== undefined) {
        serverOptions.trustedOrigins = options.trustedOrigins;
    }

    const server = createRaurusServer(serverOptions);

    const apiPath = server.path;
    const { adminPath } = admin;

    const getPageSnapshot: Raurus["getPageSnapshot"] = async (
        request,
        rawPageId,
        snapshotOptions
    ) => {
        const pageId = normalizePageId(rawPageId);

        const authorization = admin.authorize({
            request,
            operation: RAURUS_OPERATION_ENUM.PAGE_READ,
            pageId,
        });

        const resolvedAuthorization = await authorization;

        if (!resolvedAuthorization.allowed) {
            return {
                ok: false,
                error: {
                    status: resolvedAuthorization.status ?? 401,
                    message:
                        resolvedAuthorization.status === 403
                            ? "Forbidden."
                            : "Authentication required.",
                },
            };
        }

        const published = await options.content.getPublishedPage(pageId);

        const placeholders = (published?.placeholders ?? []).map((item) =>
            cloneData(item)
        );

        let canEdit = false;
        let setCookies: string[] = [];

        try {
            const { canEdit: editable, headers } =
                await admin.getSession(request);

            canEdit = editable;
            setCookies = getSetCookieValues(headers);
        } catch {
            canEdit = false;
            setCookies = [];
        }

        let hasUnpublishedDraft = false;

        if (canEdit) {
            try {
                const draft = await options.content.listPlaceholders(pageId);
                hasUnpublishedDraft = !placeholdersEqual(
                    published?.placeholders ?? [],
                    draft
                );
            } catch {
                hasUnpublishedDraft = false;
            }
        }

        const snapshot: RaurusPageSnapshot = {
            pageId,
            placeholders,
            canEdit,
            hasUnpublishedDraft,
        };

        if (snapshotOptions?.locale !== undefined) {
            snapshot.locale = snapshotOptions.locale;
        }

        return {
            ok: true,
            snapshot,
            setCookies,
        };
    };

    return {
        fetch: async (request: Request) => {
            const { pathname } = new URL(request.url);

            if (isWithinBasePath(pathname, apiPath)) {
                return await server.fetch(request);
            }

            if (isWithinBasePath(pathname, adminPath)) {
                return await admin.fetch(request);
            }

            return await server.fetch(request);
        },
        getPageSnapshot,
    };
};

const isStringBaseURL = (value: RaurusBaseURL): value is string =>
    typeof value === "string";

/**
 * Creates one fetch handler for the content API (`path`) and the built-in
 * admin surface (`adminPath`), composed from `createRaurusServer` and
 * `createRaurusAuth`.
 */
export const createRaurus: (options: RaurusOptions) => Raurus = (options) => {
    const resolveBaseURL = options.baseURL;

    if (isStringBaseURL(resolveBaseURL)) {
        return createBackend(options, resolveBaseURL);
    }

    const backends = new Map<string, Raurus>();

    const backendFor = (request: Request) => {
        const baseURL = resolveBaseURL(request);
        const cached = backends.get(baseURL);

        if (cached !== undefined) {
            return cached;
        }

        const backend = createBackend(options, baseURL);
        backends.set(baseURL, backend);

        return backend;
    };

    return {
        fetch: async (request: Request) =>
            await backendFor(request).fetch(request),
        getPageSnapshot: async (
            request: Request,
            pageId: string,
            snapshotOptions?: RaurusPageSnapshotOptions
        ) =>
            await backendFor(request).getPageSnapshot(
                request,
                pageId,
                snapshotOptions
            ),
    };
};

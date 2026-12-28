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
        pageId: string
    ) => Promise<RaurusPageSnapshotResult>;
}

const getSetCookies = (headers: Headers | null): string[] => {
    if (headers === null) {
        return [];
    }

    const withAccessor = headers as Headers & {
        getSetCookie?: () => string[];
    };

    if (typeof withAccessor.getSetCookie === "function") {
        return withAccessor.getSetCookie();
    }

    const combined = headers.get("set-cookie");

    return combined === null ? [] : [combined];
};

const createBackend = (options: RaurusOptions, baseURL: string): Raurus => {
    const admin = createRaurusAuth({
        // Better Auth's database union is not resolved by oxlint's type-aware pass.
        // oxlint-disable-next-line typescript/no-unsafe-assignment
        database: options.authDatabase,
        content: options.content,
        path: options.adminPath ?? DEFAULT_ADMIN_PATH,
        baseURL,
        secret: options.secret,
        ...(options.appName === undefined ? {} : { appName: options.appName }),
        ...(options.cookiePrefix === undefined
            ? {}
            : { cookiePrefix: options.cookiePrefix }),
        ...(options.publicDocs === undefined
            ? {}
            : { publicDocs: options.publicDocs }),
        ...(options.publicReads === undefined
            ? {}
            : { publicReads: options.publicReads }),
        ...(options.sendResetPassword === undefined
            ? {}
            : { sendResetPassword: options.sendResetPassword }),
        ...(options.setupToken === undefined
            ? {}
            : { setupToken: options.setupToken }),
        ...(options.trustedOrigins === undefined
            ? {}
            : { trustedOrigins: options.trustedOrigins }),
    });

    const server = createRaurusServer({
        storage: options.storage,
        database: options.content,
        authorize: admin.authorize,
        ...(options.path === undefined ? {} : { path: options.path }),
        ...(options.upload === undefined ? {} : { upload: options.upload }),
        ...(options.maxBodyBytes === undefined
            ? {}
            : { maxBodyBytes: options.maxBodyBytes }),
        ...(options.docs === undefined ? {} : { docs: options.docs }),
        ...(options.trustedOrigins === undefined
            ? {}
            : { trustedOrigins: options.trustedOrigins }),
    });

    const apiPath = server.path;
    const { adminPath } = admin;

    const getPageSnapshot = async (
        request: Request,
        rawPageId: string
    ): Promise<RaurusPageSnapshotResult> => {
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
            setCookies = getSetCookies(headers);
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

        return {
            ok: true,
            snapshot: { pageId, placeholders, canEdit, hasUnpublishedDraft },
            setCookies,
        };
    };

    return {
        fetch: async (request: Request): Promise<Response> => {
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

/**
 * Creates one fetch handler for the content API (`path`) and the built-in
 * admin surface (`adminPath`), composed from `createRaurusServer` and
 * `createRaurusAuth`.
 */
export const createRaurus = (options: RaurusOptions): Raurus => {
    const resolveBaseURL = options.baseURL;

    if (typeof resolveBaseURL === "string") {
        return createBackend(options, resolveBaseURL);
    }

    const backends = new Map<string, Raurus>();

    const backendFor = (request: Request): Raurus => {
        const baseURL = resolveBaseURL(request);
        let backend = backends.get(baseURL);

        if (backend === undefined) {
            backend = createBackend(options, baseURL);
            backends.set(baseURL, backend);
        }

        return backend;
    };

    return {
        fetch: async (request: Request): Promise<Response> =>
            await backendFor(request).fetch(request),
        getPageSnapshot: async (
            request: Request,
            pageId: string
        ): Promise<RaurusPageSnapshotResult> =>
            await backendFor(request).getPageSnapshot(request, pageId),
    };
};

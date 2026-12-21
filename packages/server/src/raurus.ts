import { createRaurusAuth, DEFAULT_ADMIN_PATH } from "./auth/admin";
import type { RaurusAuthOptions } from "./auth/admin";
import { isWithinBasePath } from "./authorization";
import type { ContentRepository } from "./database/types";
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

export interface Raurus {
    /** Handles both content API routes (`path`) and built-in admin routes (`adminPath`). */
    readonly fetch: (request: Request) => Promise<Response>;
}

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
    return {
        fetch: async (request: Request): Promise<Response> => {
            const baseURL = resolveBaseURL(request);
            let backend = backends.get(baseURL);
            if (backend === undefined) {
                backend = createBackend(options, baseURL);
                backends.set(baseURL, backend);
            }
            return await backend.fetch(request);
        },
    };
};

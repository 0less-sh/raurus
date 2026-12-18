import type {
    ContentRepository,
    PlaceholderData,
    RaurusAuthorization,
} from "@raurus/server";
import { betterAuth } from "better-auth";
import type { Auth, BetterAuthOptions } from "better-auth";

import { createRaurusAuthorize, ensureAuthSchema } from "./authorize";
import {
    renderDashboardPage,
    renderLoginPage,
    renderNoticePage,
    renderSetupPage,
} from "./html";

export const DEFAULT_ADMIN_PATH = "/_raurus";

const SETUP_CLAIM_ID = "raurus:setup-claim";
const MAX_ADMIN_FORM_BYTES = 64 * 1024;
const SETUP_CLAIM_TTL_MS = 60 * 60 * 1000;
const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7;
const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const CONTENT_SECURITY_POLICY =
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

export interface RaurusAdminContent {
    listPages: ContentRepository["listPages"];
    listPlaceholders: ContentRepository["listPlaceholders"];
}

export interface RaurusAuthOptions {
    /** Better Auth database adapter or a supported database instance (e.g. `node:sqlite` `DatabaseSync`, D1 binding, Kysely). */
    database: BetterAuthOptions["database"];
    /** Content repository used by the dashboard page list and Placeholder overview. */
    content?: RaurusAdminContent;
    /** Admin URL prefix. Defaults to `/_raurus`. Must not be `/`. */
    path?: string;
    /** Public base URL of the site. Better Auth reads `BETTER_AUTH_URL` when omitted. */
    baseURL?: string;
    /** Auth secret. Better Auth reads `BETTER_AUTH_SECRET` when omitted. */
    secret?: string;
    /** Additional trusted browser origins. */
    trustedOrigins?: readonly string[];
    /** One-time setup token. Better Auth setup reads `RAURUS_SETUP_TOKEN` when omitted. */
    setupToken?: string;
    appName?: string;
    cookiePrefix?: string;
    /** Allow public reads of page and asset content. Defaults to true. */
    publicReads?: boolean;
    /** Allow anonymous reads of the content API docs. Defaults to false. */
    publicDocs?: boolean;
}

export interface RaurusAuth {
    readonly auth: Auth;
    readonly fetch: (request: Request) => Promise<Response>;
    readonly authorize: RaurusAuthorization;
    readonly ensureSchema: () => Promise<void>;
    readonly adminPath: string;
}

const normalizeAdminPath = (path: string): string => {
    const trimmed = path.trim();
    if (trimmed.length === 0) {
        throw new TypeError("admin path must not be empty.");
    }
    const prefixed = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    const normalized = `/${prefixed.replaceAll(/^\/+|\/+$/gu, "")}`;
    if (normalized === "/") {
        throw new TypeError("admin path must not be '/'.");
    }
    return normalized;
};

const readEnv = (name: string): string | undefined => {
    if (typeof process === "undefined") {
        return undefined;
    }
    return process.env[name];
};

const generateSetupToken = (): string => {
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);
    return [...bytes]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
};

const tokenDigest = async (value: string): Promise<Uint8Array> => {
    const data = new TextEncoder().encode(value);
    return new Uint8Array(
        await globalThis.crypto.subtle.digest("SHA-256", data)
    );
};

const tokensMatch = async (
    provided: string,
    expected: string
): Promise<boolean> => {
    if (provided.length === 0) {
        return false;
    }
    const [left, right] = await Promise.all([
        tokenDigest(provided),
        tokenDigest(expected),
    ]);
    let different = false;
    for (let index = 0; index < left.length; index += 1) {
        if (left[index] !== right[index]) {
            different = true;
        }
    }
    return !different;
};

const isValidEmail = (value: string): boolean =>
    value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value);

const summarizePlaceholder = (
    data: PlaceholderData
): { placeholder_id: string; type: string; summary: string } => {
    if (data.type === "text") {
        const text = data.content
            .replaceAll(/<[^>]*>/gu, " ")
            .replaceAll(/\s+/gu, " ")
            .trim();
        return {
            placeholder_id: data.placeholder_id,
            type: data.type,
            summary: text.length === 0 ? "(empty)" : text,
        };
    }
    if (data.type === "image") {
        return {
            placeholder_id: data.placeholder_id,
            type: data.type,
            summary: data.url.length === 0 ? "(no image)" : data.url,
        };
    }
    return {
        placeholder_id: data.placeholder_id,
        type: data.type,
        summary: `${data.text} → ${data.link}`,
    };
};

const getSetCookies = (headers: Headers | null | undefined): string[] => {
    if (headers === null || headers === undefined) {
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

const appendSetCookies = (
    target: Headers,
    source: Headers | null | undefined
): void => {
    for (const cookie of getSetCookies(source)) {
        target.append("set-cookie", cookie);
    }
};

const baseHeaders = (): Headers => {
    const headers = new Headers();
    headers.set("cache-control", "no-store");
    headers.set("x-content-type-options", "nosniff");
    // `no-referrer` makes Chrome serialize the Origin header as `null` on
    // same-origin form POSTs, which breaks CSRF/Fetch Metadata validation.
    headers.set("referrer-policy", "same-origin");
    return headers;
};

const htmlResponse = (
    html: string,
    status = 200,
    extra?: { allow?: string; setCookies?: Headers | null | undefined }
): Response => {
    const headers = baseHeaders();
    headers.set("content-type", "text/html; charset=utf-8");
    headers.set("content-security-policy", CONTENT_SECURITY_POLICY);
    if (extra?.allow !== undefined) {
        headers.set("allow", extra.allow);
    }
    appendSetCookies(headers, extra?.setCookies);
    return new Response(html, { status, headers });
};

const redirectResponse = (
    location: string,
    status: 302 | 303,
    setCookies?: Headers | null
): Response => {
    const headers = baseHeaders();
    headers.set("location", location);
    appendSetCookies(headers, setCookies);
    return new Response(null, { status, headers });
};

const noticeResponse = (
    status: number,
    title: string,
    message: string,
    link?: { href: string; label: string },
    allow?: string
): Response =>
    htmlResponse(
        renderNoticePage({ title, message, link }),
        status,
        allow === undefined ? undefined : { allow }
    );

const parseForm = async (
    request: Request
): Promise<URLSearchParams | Response> => {
    const contentType = (
        request.headers.get("content-type") ?? ""
    ).toLowerCase();
    if (!contentType.startsWith("application/x-www-form-urlencoded")) {
        return noticeResponse(
            415,
            "Unsupported request",
            "Submit the Raurus admin form instead of a raw request."
        );
    }

    const contentLength = request.headers.get("content-length");
    if (contentLength !== null) {
        const declared = Number(contentLength);
        if (!Number.isFinite(declared) || declared > MAX_ADMIN_FORM_BYTES) {
            return noticeResponse(
                413,
                "Request too large",
                "The form submission exceeds the allowed size."
            );
        }
    }

    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_ADMIN_FORM_BYTES) {
        return noticeResponse(
            413,
            "Request too large",
            "The form submission exceeds the allowed size."
        );
    }
    return new URLSearchParams(new TextDecoder().decode(body));
};

export const createRaurusAuth = (options: RaurusAuthOptions): RaurusAuth => {
    const adminPath = normalizeAdminPath(options.path ?? DEFAULT_ADMIN_PATH);
    const baseURL = options.baseURL ?? readEnv("BETTER_AUTH_URL");
    const configuredToken = options.setupToken ?? readEnv("RAURUS_SETUP_TOKEN");
    const setupToken = configuredToken ?? generateSetupToken();
    const explicitTrustedOrigins = new Set<string>();
    if (baseURL !== undefined) {
        try {
            explicitTrustedOrigins.add(new URL(baseURL).origin);
        } catch {
            // Better Auth reports invalid base URLs at initialization.
        }
    }
    for (const origin of options.trustedOrigins ?? []) {
        try {
            explicitTrustedOrigins.add(new URL(origin).origin);
        } catch {
            // Better Auth validates patterns; exact parsing is best effort here.
        }
    }

    if (configuredToken === undefined) {
        const setupUrl = `${baseURL === undefined ? "" : baseURL.replace(/\/+$/u, "")}${adminPath}/setup?token=${encodeURIComponent(setupToken)}`;
        console.info(
            `Raurus setup token: ${setupToken}\nOpen ${setupUrl} to create the first owner.`
        );
    }

    const authOptions: BetterAuthOptions = {
        // Better Auth's database union is not resolved by oxlint's type-aware pass.
        // eslint-disable-next-line typescript/no-unsafe-assignment
        database: options.database,
        emailAndPassword: {
            enabled: true,
            disableSignUp: true,
            minPasswordLength: MIN_PASSWORD_LENGTH,
            maxPasswordLength: MAX_PASSWORD_LENGTH,
        },
        session: {
            expiresIn: SESSION_EXPIRES_IN_SECONDS,
            updateAge: SESSION_UPDATE_AGE_SECONDS,
        },
        advanced: {
            cookiePrefix: options.cookiePrefix ?? "raurus",
            defaultCookieAttributes: {
                sameSite: "lax",
            },
        },
        rateLimit: {
            enabled: true,
            window: 10,
            max: 100,
            storage: "memory",
        },
        ...(options.appName === undefined ? {} : { appName: options.appName }),
        ...(baseURL === undefined ? {} : { baseURL }),
        ...(options.secret === undefined ? {} : { secret: options.secret }),
        ...(options.trustedOrigins === undefined
            ? {}
            : { trustedOrigins: [...options.trustedOrigins] }),
    };

    const auth = betterAuth(authOptions);
    const ensureSchema = async (): Promise<void> => {
        await ensureAuthSchema(auth);
    };
    const authorize = createRaurusAuthorize(auth, {
        publicReads: options.publicReads ?? true,
        publicDocs: options.publicDocs ?? false,
    });

    const isAllowedPost = async (request: Request): Promise<boolean> => {
        const origin = request.headers.get("origin");
        if (origin !== null) {
            if (origin === "null") {
                return false;
            }
            let parsed: URL;
            try {
                parsed = new URL(origin);
            } catch {
                return false;
            }
            if (parsed.origin === new URL(request.url).origin) {
                return true;
            }
            if (explicitTrustedOrigins.has(parsed.origin)) {
                return true;
            }
            const context = await auth.$context;
            return context.isTrustedOrigin(parsed.origin);
        }
        const fetchSite = request.headers.get("sec-fetch-site");
        return fetchSite === "same-origin" || fetchSite === "none";
    };

    const readSession = async (request: Request) => {
        const result = await auth.api.getSession({
            headers: request.headers,
            returnHeaders: true,
        });
        return {
            session: result.response,
            headers: result.headers,
        };
    };

    const readAuthState = async (request: Request) => {
        const context = await auth.$context;
        const userCount = await context.internalAdapter.countTotalUsers();
        if (userCount === 0) {
            return { hasUsers: false, session: null, headers: null };
        }
        const current = await readSession(request);
        return {
            hasUsers: true,
            session: current.session,
            headers: current.headers,
        };
    };

    const handleSetupGet = async (request: Request): Promise<Response> => {
        const state = await readAuthState(request);
        if (state.hasUsers) {
            return state.session === null
                ? redirectResponse(`${adminPath}/login`, 302)
                : redirectResponse(`${adminPath}/dashboard`, 302);
        }
        const token = new URL(request.url).searchParams.get("token") ?? "";
        return htmlResponse(renderSetupPage({ path: adminPath, token }));
    };

    const handleSetupPost = async (request: Request): Promise<Response> => {
        if (!(await isAllowedPost(request))) {
            return noticeResponse(
                403,
                "Forbidden",
                "Cross-site requests cannot complete setup.",
                { href: `${adminPath}/setup`, label: "Back to setup" }
            );
        }
        const form = await parseForm(request);
        if (form instanceof Response) {
            return form;
        }

        const state = await readAuthState(request);
        if (state.hasUsers) {
            return noticeResponse(
                409,
                "Setup is closed",
                "The first owner already exists. Log in instead.",
                { href: `${adminPath}/login`, label: "Go to login" }
            );
        }

        const token = form.get("token") ?? "";
        const name = (form.get("name") ?? "").trim();
        const email = (form.get("email") ?? "").trim().toLowerCase();
        const password = form.get("password") ?? "";

        if (!(await tokensMatch(token, setupToken))) {
            return htmlResponse(
                renderSetupPage({
                    path: adminPath,
                    token: "",
                    name,
                    email,
                    error: "Invalid setup token.",
                }),
                400
            );
        }
        if (name.length === 0 || name.length > 100) {
            return htmlResponse(
                renderSetupPage({
                    path: adminPath,
                    token,
                    name,
                    email,
                    error: "Enter a name between 1 and 100 characters.",
                }),
                400
            );
        }
        if (!isValidEmail(email)) {
            return htmlResponse(
                renderSetupPage({
                    path: adminPath,
                    token,
                    name,
                    email,
                    error: "Enter a valid email address.",
                }),
                400
            );
        }
        if (
            password.length < MIN_PASSWORD_LENGTH ||
            password.length > MAX_PASSWORD_LENGTH
        ) {
            return htmlResponse(
                renderSetupPage({
                    path: adminPath,
                    token,
                    name,
                    email,
                    error: `Password must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`,
                }),
                400
            );
        }

        const context = await auth.$context;
        let reserved = false;
        try {
            reserved = await context.internalAdapter.reserveVerificationValue({
                identifier: SETUP_CLAIM_ID,
                value: "raurus-owner-setup",
                expiresAt: new Date(Date.now() + SETUP_CLAIM_TTL_MS),
            });
        } catch {
            return noticeResponse(
                500,
                "Setup unavailable",
                "Could not start owner setup. Try again."
            );
        }
        if (!reserved) {
            return noticeResponse(
                409,
                "Setup already claimed",
                "Setup is already in progress or has been completed.",
                { href: `${adminPath}/login`, label: "Go to login" }
            );
        }

        const releaseClaim = async (): Promise<void> => {
            await Promise.resolve(
                context.internalAdapter.deleteVerificationByIdentifier(
                    SETUP_CLAIM_ID
                )
            ).catch(() => false);
        };

        const usersNow = await context.internalAdapter.countTotalUsers();
        if (usersNow > 0) {
            await releaseClaim();
            return noticeResponse(
                409,
                "Setup is closed",
                "The first owner already exists. Log in instead.",
                { href: `${adminPath}/login`, label: "Go to login" }
            );
        }

        let createdUserId: string | null = null;
        try {
            const passwordHash = await context.password.hash(password);
            const user = await context.internalAdapter.createUser(
                {
                    email,
                    name,
                    emailVerified: true,
                },
                { method: "email-password" }
            );
            createdUserId = user.id;
            await context.internalAdapter.linkAccount({
                userId: user.id,
                providerId: "credential",
                accountId: user.id,
                password: passwordHash,
            });
        } catch {
            if (createdUserId !== null) {
                await Promise.resolve(
                    context.internalAdapter.deleteUser(createdUserId)
                ).catch(() => false);
            }
            await releaseClaim();
            return noticeResponse(
                500,
                "Setup failed",
                "The owner account could not be created. Try again."
            );
        }

        await releaseClaim();

        try {
            const signedIn = await auth.api.signInEmail({
                body: { email, password, rememberMe: true },
                headers: request.headers,
                returnHeaders: true,
            });
            return redirectResponse(
                `${adminPath}/dashboard`,
                303,
                signedIn.headers
            );
        } catch {
            return redirectResponse(`${adminPath}/login`, 303);
        }
    };

    const handleLoginGet = async (request: Request): Promise<Response> => {
        const url = new URL(request.url);
        const next = url.searchParams.get("next") ?? "";
        const state = await readAuthState(request);
        if (!state.hasUsers) {
            return redirectResponse(`${adminPath}/setup`, 302);
        }
        if (state.session !== null) {
            return redirectResponse(
                `${adminPath}/dashboard`,
                302,
                state.headers
            );
        }
        return htmlResponse(
            renderLoginPage({
                path: adminPath,
                next:
                    next.startsWith("/") && !next.startsWith("//")
                        ? next
                        : `${adminPath}/dashboard`,
            })
        );
    };

    const handleLoginPost = async (request: Request): Promise<Response> => {
        if (!(await isAllowedPost(request))) {
            return noticeResponse(
                403,
                "Forbidden",
                "Cross-site requests cannot sign in.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }
        const form = await parseForm(request);
        if (form instanceof Response) {
            return form;
        }
        const state = await readAuthState(request);
        if (!state.hasUsers) {
            return redirectResponse(`${adminPath}/setup`, 303);
        }
        if (state.session !== null) {
            return redirectResponse(
                `${adminPath}/dashboard`,
                303,
                state.headers
            );
        }

        const email = (form.get("email") ?? "").trim().toLowerCase();
        const password = form.get("password") ?? "";
        const rawNext = form.get("next") ?? "";
        const next =
            rawNext.startsWith("/") &&
            !rawNext.startsWith("//") &&
            !rawNext.startsWith("/\\")
                ? rawNext
                : `${adminPath}/dashboard`;

        if (!isValidEmail(email) || password.length === 0) {
            return htmlResponse(
                renderLoginPage({
                    path: adminPath,
                    next,
                    email,
                    error: "Enter your email and password.",
                }),
                400
            );
        }

        try {
            const signedIn = await auth.api.signInEmail({
                body: { email, password, rememberMe: true },
                headers: request.headers,
                returnHeaders: true,
            });
            return redirectResponse(next, 303, signedIn.headers);
        } catch (error: unknown) {
            const status =
                typeof error === "object" &&
                error !== null &&
                "status" in error &&
                typeof error.status === "number"
                    ? error.status
                    : 401;
            if (status === 429) {
                return htmlResponse(
                    renderLoginPage({
                        path: adminPath,
                        next,
                        email,
                        error: "Too many attempts. Try again later.",
                    }),
                    429
                );
            }
            return htmlResponse(
                renderLoginPage({
                    path: adminPath,
                    next,
                    email,
                    error: "Invalid email or password.",
                }),
                401
            );
        }
    };

    const handleLogoutPost = async (request: Request): Promise<Response> => {
        if (!(await isAllowedPost(request))) {
            return noticeResponse(
                403,
                "Forbidden",
                "Cross-site requests cannot log out."
            );
        }
        try {
            const signedOut = await auth.api.signOut({
                headers: request.headers,
                returnHeaders: true,
            });
            return redirectResponse(
                `${adminPath}/login`,
                303,
                signedOut.headers
            );
        } catch {
            return redirectResponse(`${adminPath}/login`, 303);
        }
    };

    const handleDashboardGet = async (request: Request): Promise<Response> => {
        const state = await readAuthState(request);
        if (!state.hasUsers) {
            return redirectResponse(`${adminPath}/setup`, 302);
        }
        if (state.session === null) {
            const url = new URL(request.url);
            const next = `${adminPath}/dashboard${url.search}`;
            return redirectResponse(
                `${adminPath}/login?next=${encodeURIComponent(next)}`,
                302
            );
        }
        if (options.content === undefined) {
            return noticeResponse(
                500,
                "Dashboard unavailable",
                "The dashboard content repository is not configured."
            );
        }

        const url = new URL(request.url);
        const pages = await options.content.listPages();
        const requestedPage = url.searchParams.get("page");
        const selectedPageId =
            requestedPage !== null &&
            pages.some((page) => page.pageId === requestedPage)
                ? requestedPage
                : (pages[0]?.pageId ?? null);
        const placeholders =
            selectedPageId === null
                ? []
                : await options.content.listPlaceholders(selectedPageId);

        return htmlResponse(
            renderDashboardPage({
                path: adminPath,
                email: state.session.user.email,
                pages,
                selectedPageId,
                placeholders: placeholders.map(summarizePlaceholder),
            }),
            200,
            { setCookies: state.headers }
        );
    };

    const handleSessionGet = async (request: Request): Promise<Response> => {
        const current = await readSession(request);
        const headers = baseHeaders();
        headers.set("content-type", "application/json; charset=utf-8");
        appendSetCookies(headers, current.headers);
        return Response.json(
            {
                authenticated: current.session !== null,
                canEdit: current.session !== null,
            },
            { status: 200, headers }
        );
    };

    const handleRootGet = async (request: Request): Promise<Response> => {
        const state = await readAuthState(request);
        if (!state.hasUsers) {
            return redirectResponse(`${adminPath}/setup`, 302);
        }
        if (state.session === null) {
            return redirectResponse(`${adminPath}/login`, 302);
        }
        return redirectResponse(`${adminPath}/dashboard`, 302, state.headers);
    };

    type AdminRouteHandler = (request: Request) => Promise<Response>;
    const adminRoutes: Record<
        string,
        { get?: AdminRouteHandler; post?: AdminRouteHandler }
    > = {
        [adminPath]: { get: handleRootGet },
        [`${adminPath}/session`]: { get: handleSessionGet },
        [`${adminPath}/setup`]: {
            get: handleSetupGet,
            post: handleSetupPost,
        },
        [`${adminPath}/login`]: {
            get: handleLoginGet,
            post: handleLoginPost,
        },
        [`${adminPath}/logout`]: { post: handleLogoutPost },
        [`${adminPath}/dashboard`]: { get: handleDashboardGet },
    };

    const fetchAdmin = async (request: Request): Promise<Response> => {
        try {
            await ensureSchema();
            const { pathname: rawPathname } = new URL(request.url);
            const pathname =
                rawPathname.length > 1
                    ? rawPathname.replaceAll(/\/+$/gu, "")
                    : rawPathname;
            if (
                pathname !== adminPath &&
                !pathname.startsWith(`${adminPath}/`)
            ) {
                return noticeResponse(
                    404,
                    "Not found",
                    "This is not a Raurus admin route."
                );
            }
            const route = adminRoutes[pathname];
            if (route === undefined) {
                return noticeResponse(
                    404,
                    "Not found",
                    "That Raurus admin page does not exist.",
                    { href: adminPath, label: "Open Raurus" }
                );
            }
            const method = request.method.toUpperCase();
            const normalizedMethod = method === "HEAD" ? "GET" : method;
            let handler: AdminRouteHandler | undefined;
            if (normalizedMethod === "GET") {
                handler = route.get;
            } else if (normalizedMethod === "POST") {
                handler = route.post;
            }
            if (handler === undefined) {
                const allowed = [
                    ...(route.get === undefined ? [] : ["GET", "HEAD"]),
                    ...(route.post === undefined ? [] : ["POST"]),
                ].join(", ");
                return noticeResponse(
                    405,
                    "Method not allowed",
                    "Use an allowed method for this admin route.",
                    undefined,
                    allowed
                );
            }
            return await handler(request);
        } catch (error: unknown) {
            console.error("Raurus admin request failed", error);
            return noticeResponse(
                500,
                "Something went wrong",
                "The Raurus admin request could not be completed."
            );
        }
    };

    return {
        auth,
        fetch: fetchAdmin,
        authorize,
        ensureSchema,
        adminPath,
    };
};

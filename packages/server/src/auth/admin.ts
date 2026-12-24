import { type } from "arktype";
import { betterAuth } from "better-auth";
import type { Auth, BetterAuthOptions } from "better-auth";

import type { RaurusAuthorization } from "../authorization";
import type { ContentRepository } from "../database/types";
import {
    PlaceholderDataSchema,
    cloneData,
    isSafePlaceholderUrl,
} from "../placeholders";
import { createRaurusAuthorize, ensureAuthSchema } from "./authorize";
// oxlint-disable-next-line import/default -- virtual module provided by inlineBundlePlugin
import dashboardClientScript from "./dashboard-client?inline-bundle";
import {
    renderDashboardPage,
    renderForgotPasswordPage,
    renderLoginPage,
    renderNoticePage,
    renderResetPasswordPage,
    renderSetupPage,
} from "./html";

import adminCss from "./admin.css?raw";

export const DEFAULT_ADMIN_PATH = "/_raurus";

const SETUP_CLAIM_ID = "raurus:setup-claim";
const MAX_ADMIN_BODY_BYTES = 64 * 1024;
const SETUP_CLAIM_TTL_MS = 10 * 60 * 1000;
const RESET_PASSWORD_TOKEN_EXPIRES_IN_SECONDS = 60 * 60;
const RECOVERY_ATTEMPT_LIMIT = 5;
const RECOVERY_ATTEMPT_WINDOW_MS = 60 * 1000;
const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7;
const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const CONTENT_SECURITY_POLICY =
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data: http: https:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

export interface RaurusAdminContent {
    listPages: ContentRepository["listPages"];
    listPlaceholders: ContentRepository["listPlaceholders"];
    savePlaceholder: ContentRepository["savePlaceholder"];
}

export interface RaurusPasswordResetEmail {
    /** Owner email address. */
    to: string;
    /** Owner display name. */
    name: string;
    /** One-time reset token. */
    token: string;
    /** Browser reset URL under the configured admin path. */
    url: string;
    /** Token lifetime in seconds. */
    expiresInSeconds: number;
}

export interface RaurusAuthOptions {
    /** Better Auth database adapter or a supported database instance (e.g. `node:sqlite` `DatabaseSync`, D1 binding, Kysely). */
    database: BetterAuthOptions["database"];
    /** Content repository used by the dashboard page list and Placeholder overview. */
    content?: RaurusAdminContent;
    /** Admin URL prefix. Defaults to `/_raurus`. Must not be `/`. */
    path?: string;
    /** Public base URL of the site. */
    baseURL: string;
    /** Auth secret. */
    secret: string;
    /** Additional trusted browser origins. */
    trustedOrigins?: readonly string[];
    /** One-time setup token. Generates and prints one when omitted. */
    setupToken?: string;
    /**
     * Email sender for browser password recovery. When omitted, the
     * forgot-password flow is disabled.
     */
    sendResetPassword?: (
        message: RaurusPasswordResetEmail
    ) => void | Promise<void>;
    appName?: string;
    cookiePrefix?: string;
    /** Allow public reads of page and asset content. Defaults to true. */
    publicReads?: boolean;
    /** Allow anonymous reads of the content API docs. Defaults to false. */
    publicDocs?: boolean;
}

export interface RaurusSession {
    authenticated: boolean;
    canEdit: boolean;
    headers: Headers;
}

export interface RaurusAuth {
    readonly auth: Auth;
    readonly fetch: (request: Request) => Promise<Response>;
    readonly authorize: RaurusAuthorization;
    readonly ensureSchema: () => Promise<void>;
    readonly adminPath: string;
    readonly getSession: (request: Request) => Promise<RaurusSession>;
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

const jsonResponse = (
    body: unknown,
    status = 200,
    setCookies?: Headers | null
): Response => {
    const headers = baseHeaders();
    headers.set("content-type", "application/json; charset=utf-8");
    appendSetCookies(headers, setCookies);
    return Response.json(body, { status, headers });
};

const apiErrorResponse = (
    status: number,
    code: string,
    message: string
): Response => jsonResponse({ error: { code, message } }, status);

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

const dashboardScriptResponse = (): Response => {
    const headers = baseHeaders();
    headers.set("content-type", "text/javascript; charset=utf-8");
    return new Response(dashboardClientScript, { headers });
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

const cssResponse = (): Response => {
    const headers = baseHeaders();
    headers.set("content-type", "text/css; charset=utf-8");
    headers.set("content-security-policy", CONTENT_SECURITY_POLICY);
    return new Response(adminCss, { status: 200, headers });
};

const noticeResponse = (
    path: string,
    status: number,
    title: string,
    message: string,
    link?: { href: string; label: string },
    allow?: string
): Response =>
    htmlResponse(
        renderNoticePage({ path, title, message, link }),
        status,
        allow === undefined ? undefined : { allow }
    );

const parseForm = async (
    request: Request,
    path: string
): Promise<URLSearchParams | Response> => {
    const contentType = (
        request.headers.get("content-type") ?? ""
    ).toLowerCase();
    if (!contentType.startsWith("application/x-www-form-urlencoded")) {
        return noticeResponse(
            path,
            415,
            "Unsupported request",
            "Submit the Raurus admin form instead of a raw request."
        );
    }

    const contentLength = request.headers.get("content-length");
    if (contentLength !== null) {
        const declared = Number(contentLength);
        if (!Number.isFinite(declared) || declared > MAX_ADMIN_BODY_BYTES) {
            return noticeResponse(
                path,
                413,
                "Request too large",
                "The form submission exceeds the allowed size."
            );
        }
    }

    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_ADMIN_BODY_BYTES) {
        return noticeResponse(
            path,
            413,
            "Request too large",
            "The form submission exceeds the allowed size."
        );
    }
    return new URLSearchParams(new TextDecoder().decode(body));
};

const parseJsonBody = async (
    request: Request
): Promise<
    | { readonly ok: true; readonly value: unknown }
    | { readonly ok: false; readonly response: Response }
> => {
    const contentType = (
        request.headers.get("content-type") ?? ""
    ).toLowerCase();
    if (!contentType.startsWith("application/json")) {
        return {
            ok: false,
            response: apiErrorResponse(
                415,
                "UNSUPPORTED_MEDIA_TYPE",
                "Send JSON to the Raurus dashboard API."
            ),
        };
    }

    const contentLength = request.headers.get("content-length");
    if (contentLength !== null) {
        const declared = Number(contentLength);
        if (!Number.isFinite(declared) || declared > MAX_ADMIN_BODY_BYTES) {
            return {
                ok: false,
                response: apiErrorResponse(
                    413,
                    "PAYLOAD_TOO_LARGE",
                    "The request body exceeds the allowed size."
                ),
            };
        }
    }

    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_ADMIN_BODY_BYTES) {
        return {
            ok: false,
            response: apiErrorResponse(
                413,
                "PAYLOAD_TOO_LARGE",
                "The request body exceeds the allowed size."
            ),
        };
    }

    try {
        const parsed: unknown = JSON.parse(new TextDecoder().decode(body));
        return { ok: true, value: parsed };
    } catch {
        return {
            ok: false,
            response: apiErrorResponse(
                400,
                "BAD_REQUEST",
                "Request body is not valid JSON."
            ),
        };
    }
};

const parseDashboardApiRoute = (
    pathname: string,
    adminPath: string
):
    | { kind: "list-pages" }
    | { kind: "list-placeholders"; pageId: string }
    | {
          kind: "save-placeholder";
          pageId: string;
          placeholderId: string;
      }
    | { kind: "not-found" }
    | { kind: "bad-request" }
    | null => {
    const base = `${adminPath}/dashboard/api`;
    if (pathname !== base && !pathname.startsWith(`${base}/`)) {
        return null;
    }
    const remainder = pathname.slice(base.length);
    if (remainder.length === 0) {
        return { kind: "not-found" };
    }
    if (!remainder.startsWith("/")) {
        return { kind: "not-found" };
    }
    const rawSegments = remainder.slice(1).split("/");
    if (rawSegments.some((segment) => segment.length === 0)) {
        return { kind: "not-found" };
    }
    const segments: string[] = [];
    for (const raw of rawSegments) {
        try {
            segments.push(decodeURIComponent(raw));
        } catch {
            return { kind: "bad-request" };
        }
    }
    const [first, pageId, third, placeholderId] = segments;
    if (first !== "pages") {
        return { kind: "not-found" };
    }
    if (segments.length === 1) {
        return { kind: "list-pages" };
    }
    if (
        segments.length === 3 &&
        pageId !== undefined &&
        third === "placeholders"
    ) {
        return { kind: "list-placeholders", pageId };
    }
    if (
        segments.length === 4 &&
        pageId !== undefined &&
        third === "placeholders" &&
        placeholderId !== undefined
    ) {
        return { kind: "save-placeholder", pageId, placeholderId };
    }
    return { kind: "not-found" };
};

const createAttemptLimiter = (max: number, windowMs: number) => {
    const buckets = new Map<string, { count: number; resetAt: number }>();
    return (key: string): boolean => {
        const now = Date.now();
        if (buckets.size > 1024) {
            for (const [bucketKey, bucket] of buckets) {
                if (bucket.resetAt <= now) {
                    buckets.delete(bucketKey);
                }
            }
        }
        const current = buckets.get(key);
        if (current === undefined || current.resetAt <= now) {
            buckets.set(key, { count: 1, resetAt: now + windowMs });
            return true;
        }
        if (current.count >= max) {
            return false;
        }
        current.count += 1;
        return true;
    };
};

const attemptKey = (request: Request): string => {
    const forwarded = request.headers.get("x-forwarded-for");
    const candidate = forwarded?.split(",")[0]?.trim();
    return candidate !== undefined && candidate.length > 0
        ? candidate
        : "local";
};

const errorStatus = (error: unknown, fallback: number): number => {
    if (typeof error === "object" && error !== null) {
        if ("statusCode" in error && typeof error.statusCode === "number") {
            return error.statusCode;
        }
        if ("status" in error && typeof error.status === "number") {
            return error.status;
        }
    }
    return fallback;
};

const createResetPasswordCallback =
    (
        sendResetPassword: (
            message: RaurusPasswordResetEmail
        ) => void | Promise<void>,
        baseURL: string,
        adminPath: string
    ) =>
    async ({
        user,
        token,
    }: {
        user: { email: string; name: string };
        token: string;
        url: string;
    }): Promise<void> => {
        const resetUrl = `${baseURL.replace(/\/+$/u, "")}${adminPath}/reset-password?token=${encodeURIComponent(token)}`;
        await sendResetPassword({
            to: user.email,
            name: user.name,
            token,
            url: resetUrl,
            expiresInSeconds: RESET_PASSWORD_TOKEN_EXPIRES_IN_SECONDS,
        });
    };

const createEmailPasswordOptions = (
    sendResetPassword:
        | ((message: RaurusPasswordResetEmail) => void | Promise<void>)
        | undefined,
    baseURL: string,
    adminPath: string
): NonNullable<BetterAuthOptions["emailAndPassword"]> => ({
    enabled: true,
    disableSignUp: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: RESET_PASSWORD_TOKEN_EXPIRES_IN_SECONDS,
    ...(sendResetPassword === undefined
        ? {}
        : {
              sendResetPassword: createResetPasswordCallback(
                  sendResetPassword,
                  baseURL,
                  adminPath
              ),
          }),
});

const reserveSetupClaim = async (
    context: Awaited<Auth["$context"]>
): Promise<boolean> => {
    let reserved = await context.internalAdapter.reserveVerificationValue({
        identifier: SETUP_CLAIM_ID,
        value: "raurus-owner-setup",
        expiresAt: new Date(Date.now() + SETUP_CLAIM_TTL_MS),
    });
    if (!reserved) {
        // `findVerificationValue` cleans an expired claim row. Retrying the
        // atomic reservation lets a crashed setup recover without manual
        // database access, while an active claim still wins.
        await context.internalAdapter.findVerificationValue(SETUP_CLAIM_ID);
        reserved = await context.internalAdapter.reserveVerificationValue({
            identifier: SETUP_CLAIM_ID,
            value: "raurus-owner-setup",
            expiresAt: new Date(Date.now() + SETUP_CLAIM_TTL_MS),
        });
    }
    return reserved;
};

export const createRaurusAuth = (options: RaurusAuthOptions): RaurusAuth => {
    const adminPath = normalizeAdminPath(options.path ?? DEFAULT_ADMIN_PATH);
    const { baseURL, secret } = options;
    const configuredToken = options.setupToken;
    const { sendResetPassword } = options;
    const passwordRecoveryEnabled = sendResetPassword !== undefined;
    const forgotPasswordLimiter = createAttemptLimiter(
        RECOVERY_ATTEMPT_LIMIT,
        RECOVERY_ATTEMPT_WINDOW_MS
    );
    const resetPasswordLimiter = createAttemptLimiter(
        RECOVERY_ATTEMPT_LIMIT,
        RECOVERY_ATTEMPT_WINDOW_MS
    );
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
        const setupUrl = `${baseURL.replace(/\/+$/u, "")}${adminPath}/setup?token=${encodeURIComponent(setupToken)}`;
        console.info(
            `Raurus setup token: ${setupToken}\nOpen ${setupUrl} to create the first owner.`
        );
    }

    const authOptions: BetterAuthOptions = {
        // Better Auth's database union is not resolved by oxlint's type-aware pass.
        // oxlint-disable-next-line typescript/no-unsafe-assignment
        database: options.database,
        emailAndPassword: createEmailPasswordOptions(
            sendResetPassword,
            baseURL,
            adminPath
        ),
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
        baseURL,
        secret,
        ...(options.appName === undefined ? {} : { appName: options.appName }),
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

    const isAllowedAdminMutation = async (
        request: Request
    ): Promise<boolean> => {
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

    const getSession = async (request: Request): Promise<RaurusSession> => {
        const current = await readSession(request);
        return {
            authenticated: current.session !== null,
            canEdit: current.session !== null,
            headers: current.headers,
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
        if (!(await isAllowedAdminMutation(request))) {
            return noticeResponse(
                adminPath,
                403,
                "Forbidden",
                "Cross-site requests cannot complete setup.",
                { href: `${adminPath}/setup`, label: "Back to setup" }
            );
        }
        const form = await parseForm(request, adminPath);
        if (form instanceof Response) {
            return form;
        }

        const state = await readAuthState(request);
        if (state.hasUsers) {
            return noticeResponse(
                adminPath,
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
            reserved = await reserveSetupClaim(context);
        } catch {
            return noticeResponse(
                adminPath,
                500,
                "Setup unavailable",
                "Could not start owner setup. Try again."
            );
        }
        if (!reserved) {
            return noticeResponse(
                adminPath,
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
                adminPath,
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
                adminPath,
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
                showForgotPassword: passwordRecoveryEnabled,
                notice:
                    url.searchParams.get("reset") === "1"
                        ? "Password updated. Log in with your new password."
                        : undefined,
            })
        );
    };

    const handleLoginPost = async (request: Request): Promise<Response> => {
        if (!(await isAllowedAdminMutation(request))) {
            return noticeResponse(
                adminPath,
                403,
                "Forbidden",
                "Cross-site requests cannot sign in.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }
        const form = await parseForm(request, adminPath);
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
            const status = errorStatus(error, 401);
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

    const handleForgotPasswordGet = async (
        request: Request
    ): Promise<Response> => {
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
        if (!passwordRecoveryEnabled) {
            return noticeResponse(
                adminPath,
                503,
                "Password recovery unavailable",
                "Password recovery is not configured for this site.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }
        return htmlResponse(renderForgotPasswordPage({ path: adminPath }));
    };

    const handleForgotPasswordPost = async (
        request: Request
    ): Promise<Response> => {
        if (!(await isAllowedAdminMutation(request))) {
            return noticeResponse(
                adminPath,
                403,
                "Forbidden",
                "Cross-site requests cannot request a password reset.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }
        if (!forgotPasswordLimiter(attemptKey(request))) {
            return noticeResponse(
                adminPath,
                429,
                "Too many requests",
                "Too many password reset attempts. Try again in a minute.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }
        const form = await parseForm(request, adminPath);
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
        if (!passwordRecoveryEnabled) {
            return noticeResponse(
                adminPath,
                503,
                "Password recovery unavailable",
                "Password recovery is not configured for this site.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }

        const email = (form.get("email") ?? "").trim().toLowerCase();
        if (!isValidEmail(email)) {
            return htmlResponse(
                renderForgotPasswordPage({
                    path: adminPath,
                    email,
                    error: "Enter a valid email address.",
                }),
                400
            );
        }

        try {
            await auth.api.requestPasswordReset({
                body: { email },
                headers: request.headers,
            });
        } catch (error: unknown) {
            console.error("Raurus password reset email failed", error);
            return noticeResponse(
                adminPath,
                500,
                "Unable to send reset link",
                "Password recovery could not be started. Try again later.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }

        return noticeResponse(
            adminPath,
            200,
            "Check your email",
            "If that email belongs to the Raurus owner, a password reset link has been sent.",
            { href: `${adminPath}/login`, label: "Back to login" }
        );
    };

    const handleResetPasswordGet = async (
        request: Request
    ): Promise<Response> => {
        const state = await readAuthState(request);
        if (!state.hasUsers) {
            return redirectResponse(`${adminPath}/setup`, 302);
        }
        if (!passwordRecoveryEnabled) {
            return noticeResponse(
                adminPath,
                503,
                "Password recovery unavailable",
                "Password recovery is not configured for this site.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }
        const token = new URL(request.url).searchParams.get("token") ?? "";
        if (token.length === 0) {
            return noticeResponse(
                adminPath,
                400,
                "Invalid reset link",
                "This password reset link is missing or invalid. Request a new one.",
                {
                    href: `${adminPath}/forgot-password`,
                    label: "Request a new reset link",
                }
            );
        }
        return htmlResponse(
            renderResetPasswordPage({ path: adminPath, token })
        );
    };

    const handleResetPasswordPost = async (
        request: Request
    ): Promise<Response> => {
        if (!(await isAllowedAdminMutation(request))) {
            return noticeResponse(
                adminPath,
                403,
                "Forbidden",
                "Cross-site requests cannot reset a password.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }
        if (!resetPasswordLimiter(attemptKey(request))) {
            return noticeResponse(
                adminPath,
                429,
                "Too many requests",
                "Too many password reset attempts. Try again in a minute.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }
        const form = await parseForm(request, adminPath);
        if (form instanceof Response) {
            return form;
        }

        const state = await readAuthState(request);
        if (!state.hasUsers) {
            return redirectResponse(`${adminPath}/setup`, 303);
        }
        if (!passwordRecoveryEnabled) {
            return noticeResponse(
                adminPath,
                503,
                "Password recovery unavailable",
                "Password recovery is not configured for this site.",
                { href: `${adminPath}/login`, label: "Back to login" }
            );
        }

        const token = form.get("token") ?? "";
        const password = form.get("password") ?? "";
        if (token.length === 0) {
            return htmlResponse(
                renderResetPasswordPage({
                    path: adminPath,
                    token: "",
                    error: "This reset link is invalid or expired. Request a new one.",
                }),
                400
            );
        }
        if (
            password.length < MIN_PASSWORD_LENGTH ||
            password.length > MAX_PASSWORD_LENGTH
        ) {
            return htmlResponse(
                renderResetPasswordPage({
                    path: adminPath,
                    token,
                    error: `Password must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`,
                }),
                400
            );
        }

        try {
            await auth.api.resetPassword({
                body: { token, newPassword: password },
            });
        } catch (error: unknown) {
            const status = errorStatus(error, 500);
            if (status === 400) {
                return htmlResponse(
                    renderResetPasswordPage({
                        path: adminPath,
                        token,
                        error: "This reset link is invalid or expired. Request a new one.",
                    }),
                    400
                );
            }
            console.error("Raurus password reset failed", error);
            return noticeResponse(
                adminPath,
                500,
                "Unable to reset password",
                "Password reset could not be completed. Try again later.",
                {
                    href: `${adminPath}/forgot-password`,
                    label: "Request a new reset link",
                }
            );
        }

        return redirectResponse(`${adminPath}/login?reset=1`, 303);
    };

    const handleLogoutPost = async (request: Request): Promise<Response> => {
        if (!(await isAllowedAdminMutation(request))) {
            return noticeResponse(
                adminPath,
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
                adminPath,
                500,
                "Dashboard unavailable",
                "The dashboard content repository is not configured."
            );
        }

        return htmlResponse(
            renderDashboardPage({
                path: adminPath,
                email: state.session.user.email,
            }),
            200,
            { setCookies: state.headers }
        );
    };

    const handleDashboardApi = async (
        request: Request,
        route:
            | { kind: "list-pages" }
            | { kind: "list-placeholders"; pageId: string }
            | {
                  kind: "save-placeholder";
                  pageId: string;
                  placeholderId: string;
              },
        method: string
    ): Promise<Response> => {
        const expectedMethod =
            route.kind === "save-placeholder" ? "PUT" : "GET";
        if (method !== expectedMethod) {
            return apiErrorResponse(
                405,
                "METHOD_NOT_ALLOWED",
                `Use ${expectedMethod} for this dashboard API route.`
            );
        }
        if (
            route.kind === "save-placeholder" &&
            !(await isAllowedAdminMutation(request))
        ) {
            return apiErrorResponse(
                403,
                "FORBIDDEN",
                "Cross-site requests cannot edit placeholders."
            );
        }
        if (options.content === undefined) {
            return apiErrorResponse(
                500,
                "INTERNAL_SERVER_ERROR",
                "The dashboard content repository is not configured."
            );
        }
        const current = await readSession(request);
        if (current.session === null) {
            return apiErrorResponse(
                401,
                "UNAUTHORIZED",
                "Authentication required."
            );
        }
        if (route.kind === "list-pages") {
            const pages = await options.content.listPages();
            return jsonResponse({ pages }, 200, current.headers);
        }
        if (route.kind === "list-placeholders") {
            const placeholders = await options.content.listPlaceholders(
                route.pageId
            );
            return jsonResponse(
                {
                    pageId: route.pageId,
                    placeholders: placeholders.map((item) => cloneData(item)),
                },
                200,
                current.headers
            );
        }
        const parsedBody = await parseJsonBody(request);
        if (!parsedBody.ok) {
            return parsedBody.response;
        }
        const result = PlaceholderDataSchema(parsedBody.value);
        if (result instanceof type.errors) {
            return apiErrorResponse(
                400,
                "BAD_REQUEST",
                "Placeholder data is invalid."
            );
        }
        if (result.placeholder_id !== route.placeholderId) {
            return apiErrorResponse(
                400,
                "BAD_REQUEST",
                "placeholder_id must match the URL."
            );
        }
        if (
            result.type === "image" &&
            !isSafePlaceholderUrl("image", result.url)
        ) {
            return apiErrorResponse(
                400,
                "BAD_REQUEST",
                "Image URL is not allowed."
            );
        }
        if (
            result.type === "link" &&
            !isSafePlaceholderUrl("link", result.link)
        ) {
            return apiErrorResponse(
                400,
                "BAD_REQUEST",
                "Link URL is not allowed."
            );
        }
        const saved = cloneData(result);
        await options.content.savePlaceholder(route.pageId, saved);
        return jsonResponse(saved, 200, current.headers);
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

    type AdminRouteHandler = (request: Request) => Response | Promise<Response>;
    const adminRoutes: Record<
        string,
        { get?: AdminRouteHandler; post?: AdminRouteHandler }
    > = {
        [adminPath]: { get: handleRootGet },
        [`${adminPath}/session`]: { get: handleSessionGet },
        [`${adminPath}/style.css`]: {
            get: () => cssResponse(),
        },
        [`${adminPath}/setup`]: {
            get: handleSetupGet,
            post: handleSetupPost,
        },
        [`${adminPath}/login`]: {
            get: handleLoginGet,
            post: handleLoginPost,
        },
        [`${adminPath}/forgot-password`]: {
            get: handleForgotPasswordGet,
            post: handleForgotPasswordPost,
        },
        [`${adminPath}/reset-password`]: {
            get: handleResetPasswordGet,
            post: handleResetPasswordPost,
        },
        [`${adminPath}/logout`]: { post: handleLogoutPost },
        [`${adminPath}/dashboard.js`]: { get: dashboardScriptResponse },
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
                    adminPath,
                    404,
                    "Not found",
                    "This is not a Raurus admin route."
                );
            }
            const method = request.method.toUpperCase();
            const normalizedMethod = method === "HEAD" ? "GET" : method;
            const dashboardApiRoute = parseDashboardApiRoute(
                pathname,
                adminPath
            );
            if (dashboardApiRoute !== null) {
                if (dashboardApiRoute.kind === "not-found") {
                    return apiErrorResponse(404, "NOT_FOUND", "Not found.");
                }
                if (dashboardApiRoute.kind === "bad-request") {
                    return apiErrorResponse(
                        400,
                        "BAD_REQUEST",
                        "Invalid dashboard API path."
                    );
                }
                return await handleDashboardApi(
                    request,
                    dashboardApiRoute,
                    normalizedMethod
                );
            }
            const route = adminRoutes[pathname];
            if (route === undefined) {
                return noticeResponse(
                    adminPath,
                    404,
                    "Not found",
                    "That Raurus admin page does not exist.",
                    { href: adminPath, label: "Open Raurus" }
                );
            }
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
                    adminPath,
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
            try {
                const { pathname } = new URL(request.url);
                if (parseDashboardApiRoute(pathname, adminPath) !== null) {
                    return apiErrorResponse(
                        500,
                        "INTERNAL_SERVER_ERROR",
                        "The Raurus dashboard request could not be completed."
                    );
                }
            } catch {
                // Fall through to the HTML notice when the request URL is invalid.
            }
            return noticeResponse(
                adminPath,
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
        getSession,
    };
};

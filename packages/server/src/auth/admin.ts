import type { RaurusTranslator } from "@raurus/shared";
import { type } from "arktype";
import { betterAuth } from "better-auth";
import type { Auth, BetterAuthOptions } from "better-auth";

import type { RaurusAuthorization } from "../authorization";
import type { ContentRepository, PageSummary } from "../database/types";
import {
    PLACEHOLDER_TYPE_ENUM,
    PlaceholderDataSchema,
    cloneData,
    isSafePlaceholderUrl,
} from "../placeholders";
import type { PlaceholderData } from "../placeholders";
import { getSetCookieValues } from "../type-guards";
import { createRaurusAuthorize, ensureAuthSchema } from "./authorize";
import {
    CONTENT_SECURITY_POLICY,
    DEFAULT_ADMIN_PATH,
    MAX_ADMIN_BODY_BYTES,
    MAX_PASSWORD_LENGTH,
    MIN_PASSWORD_LENGTH,
    RECOVERY_ATTEMPT_LIMIT,
    RECOVERY_ATTEMPT_WINDOW_MS,
    RESET_PASSWORD_TOKEN_EXPIRES_IN_SECONDS,
    SESSION_EXPIRES_IN_SECONDS,
    SESSION_UPDATE_AGE_SECONDS,
    SETUP_CLAIM_ID,
    SETUP_CLAIM_TTL_MS,
} from "./constants";
import type { RedirectStatus } from "./constants";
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

export interface RaurusAdminContent {
    listPages: ContentRepository["listPages"];
    listPlaceholders: ContentRepository["listPlaceholders"];
    savePlaceholder: ContentRepository["savePlaceholder"];
}

export interface RaurusPasswordResetEmail {
    /** Owner email address. */
    to: string;
    /** Owner display name (derived from the owner email local part). */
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
    /** Locale-bound Raurus UI copy translator for Admin surface pages and the Dashboard. */
    translator?: RaurusTranslator;
    /** Per-request translator resolver for applications with request locale detection. */
    getTranslator?: (request: Request) => RaurusTranslator;
    /** Target for the Dashboard "View site" link. Defaults to `/`. */
    viewSiteHref?: string | ((request: Request) => string);
    /** HTML lang attribute for Admin surface pages. Defaults to `en`. */
    adminLocale?: string;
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

const isViewSiteResolver = (
    value: RaurusAuthOptions["viewSiteHref"]
): value is (request: Request) => string => typeof value === "function";

const normalizeAdminPath = (path: string) => {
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

const HEX_DIGITS = "0123456789abcdef";

const encodeHex = (bytes: Uint8Array) => {
    let encoded = "";

    for (const byte of bytes) {
        const high = Math.floor(byte / 16);
        const low = byte % 16;
        encoded += HEX_DIGITS.charAt(high) + HEX_DIGITS.charAt(low);
    }

    return encoded;
};

const generateSetupToken = () => {
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);

    return encodeHex(bytes);
};

const tokenDigest = async (value: string) => {
    const data = new TextEncoder().encode(value);

    return new Uint8Array(
        await globalThis.crypto.subtle.digest("SHA-256", data)
    );
};

const tokensMatch = async (provided: string, expected: string) => {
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

const isValidEmail = (value: string) =>
    value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value);

const ownerNameFromEmail = (email: string) => {
    const localPart = email.slice(0, email.indexOf("@"));

    return localPart.length > 0 ? localPart : email;
};

const appendSetCookies = (
    target: Headers,
    source: Headers | null | undefined
) => {
    for (const cookie of getSetCookieValues(source)) {
        target.append("set-cookie", cookie);
    }
};

const baseHeaders = () => {
    const headers = new Headers();
    headers.set("cache-control", "no-store");
    headers.set("x-content-type-options", "nosniff");
    headers.set("referrer-policy", "same-origin");

    return headers;
};

interface AdminApiErrorBody {
    error: { code: string; message: string };
}

interface AdminPagesBody {
    pages: PageSummary[];
}

interface AdminPlaceholdersBody {
    pageId: string;
    placeholders: PlaceholderData[];
}

type AdminJsonBody =
    | AdminApiErrorBody
    | AdminPagesBody
    | AdminPlaceholdersBody
    | PlaceholderData;

const jsonResponse = (
    body: AdminJsonBody,
    status = 200,
    setCookies?: Headers | null
) => {
    const headers = baseHeaders();
    headers.set("content-type", "application/json; charset=utf-8");
    appendSetCookies(headers, setCookies);

    return Response.json(body, { status, headers });
};

const apiErrorResponse = (status: number, code: string, message: string) =>
    jsonResponse({ error: { code, message } }, status);

const htmlResponse = (
    html: string,
    status = 200,
    extra?: { allow?: string; setCookies?: Headers | null | undefined }
) => {
    const headers = baseHeaders();
    headers.set("content-type", "text/html; charset=utf-8");
    headers.set("content-security-policy", CONTENT_SECURITY_POLICY);

    if (extra?.allow !== undefined) {
        headers.set("allow", extra.allow);
    }

    appendSetCookies(headers, extra?.setCookies);

    return new Response(html, { status, headers });
};

const dashboardScriptResponse = () => {
    const headers = baseHeaders();
    headers.set("content-type", "text/javascript; charset=utf-8");

    return new Response(dashboardClientScript, { headers });
};

const redirectResponse = (
    location: string,
    status: RedirectStatus,
    setCookies?: Headers | null
) => {
    const headers = baseHeaders();
    headers.set("location", location);
    appendSetCookies(headers, setCookies);

    return new Response(null, { status, headers });
};

const cssResponse = () => {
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
) =>
    htmlResponse(
        renderNoticePage({ path, title, message, link }),
        status,
        allow === undefined ? undefined : { allow }
    );

const parseForm = async (request: Request, path: string) => {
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

const parseJsonBody: (
    request: Request
) => Promise<
    { ok: true; value: unknown } | { ok: false; response: Response }
> = async (request) => {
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

type DashboardApiRoute =
    | { kind: "not-found" }
    | { kind: "bad-request" }
    | { kind: "list-pages" }
    | { kind: "list-placeholders"; pageId: string }
    | {
          kind: "save-placeholder";
          pageId: string;
          placeholderId: string;
      };

const parseDashboardApiRoute: (
    pathname: string,
    adminPath: string
) => DashboardApiRoute | null = (pathname, adminPath) => {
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

    return (key: string) => {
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

const attemptKey = (request: Request) => {
    const forwarded = request.headers.get("x-forwarded-for");
    const candidate = forwarded?.split(",")[0]?.trim();

    return candidate !== undefined && candidate.length > 0
        ? candidate
        : "local";
};

interface StatusCodeError {
    statusCode: number;
}

interface StatusFieldError {
    status: number;
}

const hasNumericStatusCode = (error: unknown): error is StatusCodeError =>
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number";

const hasNumericStatus = (error: unknown): error is StatusFieldError =>
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number";

const originFromValue = (value: string) => {
    try {
        return new URL(value).origin;
    } catch (error: unknown) {
        console.warn(`Raurus ignored invalid origin: ${value}`, error);

        return null;
    }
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
    }) => {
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
) => {
    const emailAndPassword = {
        enabled: true,
        disableSignUp: true,
        minPasswordLength: MIN_PASSWORD_LENGTH,
        maxPasswordLength: MAX_PASSWORD_LENGTH,
        revokeSessionsOnPasswordReset: true,
        resetPasswordTokenExpiresIn: RESET_PASSWORD_TOKEN_EXPIRES_IN_SECONDS,
    };

    if (sendResetPassword === undefined) {
        return emailAndPassword;
    }

    return {
        ...emailAndPassword,
        sendResetPassword: createResetPasswordCallback(
            sendResetPassword,
            baseURL,
            adminPath
        ),
    };
};

const reserveSetupClaim = async (context: Awaited<Auth["$context"]>) => {
    let reserved = await context.internalAdapter.reserveVerificationValue({
        identifier: SETUP_CLAIM_ID,
        value: "raurus-owner-setup",
        expiresAt: new Date(Date.now() + SETUP_CLAIM_TTL_MS),
    });

    if (!reserved) {
        await context.internalAdapter.findVerificationValue(SETUP_CLAIM_ID);
        reserved = await context.internalAdapter.reserveVerificationValue({
            identifier: SETUP_CLAIM_ID,
            value: "raurus-owner-setup",
            expiresAt: new Date(Date.now() + SETUP_CLAIM_TTL_MS),
        });
    }

    return reserved;
};

export const createRaurusAuth: (options: RaurusAuthOptions) => RaurusAuth = (
    options
) => {
    const adminPath = normalizeAdminPath(options.path ?? DEFAULT_ADMIN_PATH);
    const { baseURL, secret } = options;
    const adminLocale = options.adminLocale ?? "en";

    const resolveTranslator = (request: Request) =>
        options.getTranslator?.(request) ?? options.translator;

    const resolveViewSiteHref = (request: Request) =>
        isViewSiteResolver(options.viewSiteHref)
            ? options.viewSiteHref(request)
            : (options.viewSiteHref ?? "/");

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

    const baseOrigin = originFromValue(baseURL);

    if (baseOrigin !== null) {
        explicitTrustedOrigins.add(baseOrigin);
    }

    for (const origin of options.trustedOrigins ?? []) {
        const parsedOrigin = originFromValue(origin);

        if (parsedOrigin !== null) {
            explicitTrustedOrigins.add(parsedOrigin);
        }
    }

    if (configuredToken === undefined) {
        const setupUrl = `${baseURL.replace(/\/+$/u, "")}${adminPath}/setup?token=${encodeURIComponent(setupToken)}`;
        console.info(
            `Raurus setup token: ${setupToken}\nOpen ${setupUrl} to create the first owner.`
        );
    }

    const authOptions: BetterAuthOptions = {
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
    };

    if (options.appName !== undefined) {
        authOptions.appName = options.appName;
    }

    if (options.trustedOrigins !== undefined) {
        authOptions.trustedOrigins = [...options.trustedOrigins];
    }

    const auth = betterAuth(authOptions);

    const ensureSchema = async () => {
        await ensureAuthSchema(auth);
    };

    const authorize = createRaurusAuthorize(auth, {
        publicReads: options.publicReads ?? true,
        publicDocs: options.publicDocs ?? false,
    });

    const isAllowedAdminMutation = async (request: Request) => {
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

    const getSession = async (request: Request) => {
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

    const handleSetupGet = async (request: Request) => {
        const state = await readAuthState(request);

        if (state.hasUsers) {
            return state.session === null
                ? redirectResponse(`${adminPath}/login`, 302)
                : redirectResponse(`${adminPath}/dashboard`, 302);
        }

        const token = new URL(request.url).searchParams.get("token") ?? "";

        return htmlResponse(
            renderSetupPage({
                path: adminPath,
                token,
                locale: adminLocale,
                translator: resolveTranslator(request),
            })
        );
    };

    const handleSetupPost = async (request: Request) => {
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
        const email = (form.get("email") ?? "").trim().toLowerCase();
        const password = form.get("password") ?? "";

        if (!(await tokensMatch(token, setupToken))) {
            return htmlResponse(
                renderSetupPage({
                    path: adminPath,
                    token: "",
                    email,
                    error: "Invalid setup token.",
                    locale: adminLocale,
                    translator: resolveTranslator(request),
                }),
                400
            );
        }

        if (!isValidEmail(email)) {
            return htmlResponse(
                renderSetupPage({
                    path: adminPath,
                    token,
                    email,
                    error: "Enter a valid email address.",
                    locale: adminLocale,
                    translator: resolveTranslator(request),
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
                    email,
                    error: `Password must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`,
                    locale: adminLocale,
                    translator: resolveTranslator(request),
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

        const releaseClaim = async () => {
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
                    name: ownerNameFromEmail(email),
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

    const handleLoginGet = async (request: Request) => {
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
                locale: adminLocale,
                translator: resolveTranslator(request),
                notice:
                    url.searchParams.get("reset") === "1"
                        ? "Password updated. Log in with your new password."
                        : undefined,
            })
        );
    };

    const handleLoginPost = async (request: Request) => {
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
                    locale: adminLocale,
                    translator: resolveTranslator(request),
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
            let status = 401;

            if (hasNumericStatusCode(error)) {
                status = error.statusCode;
            } else if (hasNumericStatus(error)) {
                const { status: statusValue } = error;
                status = statusValue;
            }

            if (status === 429) {
                return htmlResponse(
                    renderLoginPage({
                        path: adminPath,
                        next,
                        email,
                        error: "Too many attempts. Try again later.",
                        locale: adminLocale,
                        translator: resolveTranslator(request),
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
                    locale: adminLocale,
                    translator: resolveTranslator(request),
                }),
                401
            );
        }
    };

    const handleForgotPasswordGet = async (request: Request) => {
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

        return htmlResponse(
            renderForgotPasswordPage({
                path: adminPath,
                locale: adminLocale,
                translator: resolveTranslator(request),
            })
        );
    };

    const handleForgotPasswordPost = async (request: Request) => {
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
                    locale: adminLocale,
                    translator: resolveTranslator(request),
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

    const handleResetPasswordGet = async (request: Request) => {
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
            renderResetPasswordPage({
                path: adminPath,
                token,
                locale: adminLocale,
                translator: resolveTranslator(request),
            })
        );
    };

    const handleResetPasswordPost = async (request: Request) => {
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
                    locale: adminLocale,
                    translator: resolveTranslator(request),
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
                    locale: adminLocale,
                    translator: resolveTranslator(request),
                }),
                400
            );
        }

        try {
            await auth.api.resetPassword({
                body: { token, newPassword: password },
            });
        } catch (error: unknown) {
            let status = 500;

            if (hasNumericStatusCode(error)) {
                status = error.statusCode;
            } else if (hasNumericStatus(error)) {
                const { status: statusValue } = error;
                status = statusValue;
            }

            if (status === 400) {
                return htmlResponse(
                    renderResetPasswordPage({
                        path: adminPath,
                        token,
                        error: "This reset link is invalid or expired. Request a new one.",
                        locale: adminLocale,
                        translator: resolveTranslator(request),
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

    const handleLogoutPost = async (request: Request) => {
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

    const handleDashboardGet = async (request: Request) => {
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
                viewSiteHref: resolveViewSiteHref(request),
                locale: adminLocale,
                translator: resolveTranslator(request),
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
    ) => {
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
            result.type === PLACEHOLDER_TYPE_ENUM.IMAGE &&
            !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.IMAGE, result.url)
        ) {
            return apiErrorResponse(
                400,
                "BAD_REQUEST",
                "Image URL is not allowed."
            );
        }

        if (
            result.type === PLACEHOLDER_TYPE_ENUM.LINK &&
            !isSafePlaceholderUrl(PLACEHOLDER_TYPE_ENUM.LINK, result.link)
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

    const handleSessionGet = async (request: Request) => {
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

    const handleRootGet = async (request: Request) => {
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

    interface AdminRouteHandlers {
        get?: AdminRouteHandler;
        post?: AdminRouteHandler;
    }

    const adminRoutes = new Map<string, AdminRouteHandlers>([
        [adminPath, { get: handleRootGet }],
        [`${adminPath}/session`, { get: handleSessionGet }],
        [
            `${adminPath}/style.css`,
            {
                get: () => cssResponse(),
            },
        ],
        [
            `${adminPath}/setup`,
            {
                get: handleSetupGet,
                post: handleSetupPost,
            },
        ],
        [
            `${adminPath}/login`,
            {
                get: handleLoginGet,
                post: handleLoginPost,
            },
        ],
        [
            `${adminPath}/forgot-password`,
            {
                get: handleForgotPasswordGet,
                post: handleForgotPasswordPost,
            },
        ],
        [
            `${adminPath}/reset-password`,
            {
                get: handleResetPasswordGet,
                post: handleResetPasswordPost,
            },
        ],
        [`${adminPath}/logout`, { post: handleLogoutPost }],
        [`${adminPath}/dashboard.js`, { get: dashboardScriptResponse }],
        [`${adminPath}/dashboard`, { get: handleDashboardGet }],
    ]);

    const fetchAdmin: RaurusAuth["fetch"] = async (request: Request) => {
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

            const route = adminRoutes.get(pathname);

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

            if (URL.canParse(request.url)) {
                const { pathname } = new URL(request.url);

                if (parseDashboardApiRoute(pathname, adminPath) !== null) {
                    return apiErrorResponse(
                        500,
                        "INTERNAL_SERVER_ERROR",
                        "The Raurus dashboard request could not be completed."
                    );
                }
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

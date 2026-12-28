import type { RaurusPageSnapshot } from "@raurus/react";
import { normalizePageId } from "@raurus/server";
import type { Raurus } from "@raurus/server";
import { createRaurusPagePaths } from "@raurus/shared";
import type { RaurusPagePaths } from "@raurus/shared";

export const RAURUS_PATHNAME_HEADER = "x-raurus-pathname";
const VINEXT_INVOKE_PATH_HEADER = "x-invoke-path";
const DEFAULT_SNAPSHOT_ORIGIN = "http://raurus.local";

export class RaurusVinextSnapshotError extends Error {
    readonly status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "RaurusVinextSnapshotError";
        this.status = status;
    }
}

export interface RaurusVinextReadonlyHeaders {
    get: (name: string) => string | null;
}

export interface RaurusVinextCookie {
    name: string;
    value: string;
}

export interface RaurusVinextSnapshotInput {
    /** Incoming request headers (e.g. `await headers()` from `next/headers`). */
    headers: RaurusVinextReadonlyHeaders;
    /** Incoming request cookies (e.g. `(await cookies()).getAll()`). */
    cookies?: readonly RaurusVinextCookie[];
    /** Origin used to construct the Request passed to `getPageSnapshot`. */
    origin?: string;
    /** Explicit pathname override; defaults to the middleware-injected header. */
    pathname?: string;
    /** Locale resolved by the application i18n runtime. */
    locale?: string;
    /** Page path policy used to resolve the public pathname and locale. */
    pagePaths?: RaurusPagePaths;
}

/**
 * Build the request headers to pass to `NextResponse.next({ request: {
 * headers } })` in middleware/proxy so the root Server Component can read the
 * browser pathname from `headers()`.
 */
export const createRaurusPathnameRequestHeaders = (
    pathname: string,
    requestHeaders?: HeadersInit
) => {
    const headers = new Headers(requestHeaders);
    headers.set(RAURUS_PATHNAME_HEADER, normalizePageId(pathname));

    return headers;
};

export interface RaurusVinextSnapshotResult {
    snapshot: RaurusPageSnapshot;
    /** Better Auth session-refresh cookies; attach to the HTTP response where mutable (route handlers/actions). */
    setCookies: string[];
}

/**
 * Loads a published Raurus page snapshot in a Vinext / Next App Router Server
 * Component or Route Handler and returns the serializable snapshot plus Better
 * Auth session-refresh cookies. Forwards cookies to `getPageSnapshot` and
 * throws `RaurusVinextSnapshotError` carrying the snapshot HTTP status on
 * authorization failure. Route handlers/actions may attach `setCookies`;
 * Server Component render callers should use `loadRaurusVinextSnapshot` and
 * mark the response private/no-store because the snapshot embeds `canEdit`.
 */
export const loadRaurusVinextSnapshotResult = async (
    raurus: Raurus,
    input: RaurusVinextSnapshotInput
) => {
    const rawPathname =
        input.pathname ??
        input.headers.get(RAURUS_PATHNAME_HEADER) ??
        input.headers.get(VINEXT_INVOKE_PATH_HEADER) ??
        "/";

    const pagePaths = input.pagePaths ?? createRaurusPagePaths();

    const pageId = pagePaths.resolvePageId(
        input.locale === undefined
            ? { pathname: rawPathname }
            : { locale: input.locale, pathname: rawPathname }
    );

    const forwardedHeaders = new Headers();

    const cookieHeader =
        input.cookies === undefined
            ? input.headers.get("cookie")
            : input.cookies
                  .map(({ name, value }) => `${name}=${value}`)
                  .join("; ");

    if (cookieHeader !== null && cookieHeader.length > 0) {
        forwardedHeaders.set("cookie", cookieHeader);
    }

    const request = new Request(
        new URL(pageId, input.origin ?? DEFAULT_SNAPSHOT_ORIGIN).toString(),
        { headers: forwardedHeaders }
    );

    const result =
        input.locale === undefined
            ? await raurus.getPageSnapshot(request, pageId)
            : await raurus.getPageSnapshot(request, pageId, {
                  locale: input.locale,
              });

    if (!result.ok) {
        throw new RaurusVinextSnapshotError(
            result.error.message,
            result.error.status
        );
    }

    return { snapshot: result.snapshot, setCookies: result.setCookies };
};

/**
 * Convenience wrapper returning only the serializable snapshot for Server
 * Component props. Server Components cannot mutate response cookies during
 * render; use `loadRaurusVinextSnapshotResult` in route handlers/actions when
 * session-refresh cookies must be forwarded.
 */
export const loadRaurusVinextSnapshot = async (
    raurus: Raurus,
    input: RaurusVinextSnapshotInput
) => {
    const result = await loadRaurusVinextSnapshotResult(raurus, input);

    return result.snapshot;
};

export {
    createCookieLocaleRaurusPagePaths,
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
} from "@raurus/shared";

export type { RaurusPagePaths } from "@raurus/shared";

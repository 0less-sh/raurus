import type { Raurus } from "@raurus/server";
import { createRaurusPagePaths } from "@raurus/shared";
import type { RaurusPagePaths } from "@raurus/shared";
import {
    appendResponseHeader,
    getRequest,
    getRequestUrl,
} from "@tanstack/react-start/server";

export class RaurusStartSnapshotError extends Error {
    readonly status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "RaurusStartSnapshotError";
        this.status = status;
    }
}

export interface RaurusStartSnapshotInput {
    /** Request to read cookies and headers from; defaults to the active Start request. */
    request?: Request;
    /** Pathname to load; defaults to the active Start request URL pathname. */
    pathname?: string;
    /** Locale resolved by the application i18n runtime. */
    locale?: string;
    /** Page path policy used to resolve the public pathname and locale. */
    pagePaths?: RaurusPagePaths;
}

/**
 * Loads a published Raurus page snapshot for a TanStack Start server function
 * or root route loader running on the server. Uses the active request
 * cookies/headers, forwards Better Auth session `Set-Cookie` headers, and throws
 * an Error carrying the snapshot HTTP status on authorization failure.
 */
export const loadRaurusStartSnapshot = async (
    raurus: Raurus,
    input: RaurusStartSnapshotInput = {}
) => {
    const request = input.request ?? getRequest();
    const pathname = input.pathname ?? getRequestUrl().pathname;
    const pagePaths = input.pagePaths ?? createRaurusPagePaths();

    const pageId = pagePaths.resolvePageId(
        input.locale === undefined
            ? { pathname }
            : { locale: input.locale, pathname }
    );

    const result =
        input.locale === undefined
            ? await raurus.getPageSnapshot(request, pageId)
            : await raurus.getPageSnapshot(request, pageId, {
                  locale: input.locale,
              });

    if (!result.ok) {
        throw new RaurusStartSnapshotError(
            result.error.message,
            result.error.status
        );
    }

    for (const cookie of result.setCookies) {
        appendResponseHeader("set-cookie", cookie);
    }

    return result.snapshot;
};

export {
    createCookieLocaleRaurusPagePaths,
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
} from "@raurus/shared";

export type { RaurusPagePaths } from "@raurus/shared";

import type { RaurusPageSnapshot } from "@raurus/react";
import { normalizePageId } from "@raurus/server";
import type { Raurus } from "@raurus/server";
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
): Promise<RaurusPageSnapshot> => {
    const request = input.request ?? getRequest();
    const pathname = input.pathname ?? getRequestUrl().pathname;
    const pageId = normalizePageId(pathname);
    const result = await raurus.getPageSnapshot(request, pageId);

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

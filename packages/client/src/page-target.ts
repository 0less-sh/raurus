import { normalizePageId } from "@raurus/core/page-paths";
import type { RaurusPagePaths } from "@raurus/core/page-paths";

import type { PageClientSnapshot } from "./page-client";

export interface ResolvePageTargetOptions {
    pathname: string;
    pagePaths: RaurusPagePaths;
    pageId?: string | undefined;
    locale?: string | undefined;
    initialSnapshot?: PageClientSnapshot | null | undefined;
}

export interface ResolvedPageTarget {
    pageId: string;
    snapshot: PageClientSnapshot | null;
}

export const trimTrailingSlash = (value: string) => {
    const trimmed = value.trim();

    if (trimmed.length <= 1) {
        return trimmed.length === 0 ? "/" : trimmed;
    }

    return trimmed.replace(/\/+$/u, "");
};

export const resolvePageTarget = (options: ResolvePageTargetOptions) => {
    const resolved = options.pagePaths.resolvePageId(
        options.locale === undefined
            ? { pathname: options.pathname }
            : { pathname: options.pathname, locale: options.locale }
    );

    const snapshot = options.initialSnapshot ?? null;

    const snapshotPageId =
        snapshot === null ? null : normalizePageId(snapshot.pageId);

    const explicitPageId =
        options.pageId === undefined ? null : normalizePageId(options.pageId);

    const snapshotMatchesRoute =
        explicitPageId === null
            ? typeof window === "undefined" || resolved === snapshotPageId
            : explicitPageId === snapshotPageId;

    if (explicitPageId !== null) {
        return {
            pageId: explicitPageId,
            snapshot: snapshotMatchesRoute ? snapshot : null,
        };
    }

    if (snapshotMatchesRoute && snapshotPageId !== null) {
        return { pageId: snapshotPageId, snapshot };
    }

    return { pageId: resolved, snapshot: null };
};

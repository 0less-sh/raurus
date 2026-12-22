"use client";

import {
    normalizePathname,
    RaurusPageProvider,
    usePathname,
} from "@raurus/react";
import type { RaurusPageSnapshot, UseRaurusPageOptions } from "@raurus/react";
import type { ReactNode } from "react";
import { useState } from "react";

export interface RaurusVinextProviderProps extends Omit<
    UseRaurusPageOptions,
    "initialSnapshot" | "pageId" | "onDirtyChange" | "blocker"
> {
    /** Serializable snapshot loaded in a Server Component; omit for client-fetch mode. */
    snapshot?: RaurusPageSnapshot | null;
    children?: ReactNode;
    fallback?: ReactNode;
    errorFallback?: (message: string) => ReactNode;
}

/**
 * Client wrapper around `RaurusPageProvider` for Vinext / Next App Router.
 * Pass a serializable snapshot from a Server Component, or omit it for pure
 * client-fetch / SPA mode. The provider remounts by the current client page id
 * so Placeholder state resets across navigation; later routes fetch on the
 * client because root layouts do not re-run on navigation.
 */
export const RaurusVinextProvider = ({
    snapshot = null,
    children,
    ...options
}: RaurusVinextProviderProps): ReactNode => {
    const snapshotServerPath = snapshot?.pageId;
    const pathname = usePathname(snapshotServerPath);
    const snapshotPageId =
        snapshot === null ? null : normalizePathname(snapshot.pageId);
    const livePageId = pathname;
    const [discardedSnapshot, setDiscardedSnapshot] =
        useState<RaurusPageSnapshot | null>(null);
    if (
        snapshot !== null &&
        livePageId !== snapshotPageId &&
        discardedSnapshot !== snapshot
    ) {
        setDiscardedSnapshot(snapshot);
    }
    const snapshotForPage =
        snapshot !== null &&
        discardedSnapshot !== snapshot &&
        snapshotPageId === livePageId
            ? snapshot
            : null;
    return (
        <RaurusPageProvider
            {...options}
            key={livePageId}
            pageId={livePageId}
            {...(snapshotForPage === null
                ? {}
                : { initialSnapshot: snapshotForPage })}
        >
            {children}
        </RaurusPageProvider>
    );
};

export type { RaurusPageSnapshot as RaurusVinextPageSnapshot } from "@raurus/react";

"use client";

import { normalizePathname, RaurusPageProvider } from "@raurus/react";
import type { RaurusPageSnapshot, UseRaurusPageOptions } from "@raurus/react";
import { useBlocker, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useCallback, useRef, useState } from "react";

export interface RaurusStartProviderProps extends Omit<
    UseRaurusPageOptions,
    "initialSnapshot" | "pageId" | "onDirtyChange" | "blocker" | "registerFlush"
> {
    /** Serializable snapshot loaded from the TanStack Start root route loader. */
    snapshot: RaurusPageSnapshot;
    children?: ReactNode;
    fallback?: ReactNode;
    errorFallback?: (message: string) => ReactNode;
}

const FlushBeforeNavigate = ({
    flushRef,
}: {
    flushRef: { current: (() => Promise<void>) | null };
}) => {
    useBlocker({
        // RaurusPageProvider already attaches a beforeunload listener that
        // only prompts while draft edits are pending.
        enableBeforeUnload: false,
        shouldBlockFn: async () => {
            const flush = flushRef.current;

            if (flush === null) {
                return false;
            }

            try {
                await flush();

                return false;
            } catch {
                return true;
            }
        },
    });

    return null;
};

/**
 * Client wrapper around `RaurusPageProvider` for TanStack Start. Seeds the
 * server snapshot, remounts keyed by the current page id so Placeholder state
 * resets across navigation, and flushes pending draft saves before client
 * navigation (blocking navigation if the flush fails).
 */
export const RaurusStartProvider = ({
    snapshot,
    children,
    ...options
}: RaurusStartProviderProps): ReactNode => {
    const location = useLocation();
    const livePageId = normalizePathname(location.pathname);
    const snapshotPageId = normalizePathname(snapshot.pageId);

    const [discardedSnapshot, setDiscardedSnapshot] =
        useState<RaurusPageSnapshot | null>(null);

    if (livePageId !== snapshotPageId && discardedSnapshot !== snapshot) {
        setDiscardedSnapshot(snapshot);
    }

    const snapshotForPage =
        discardedSnapshot !== snapshot && livePageId === snapshotPageId
            ? snapshot
            : null;

    const flushRef = useRef<(() => Promise<void>) | null>(null);

    const registerFlush = useCallback((flush: (() => Promise<void>) | null) => {
        flushRef.current = flush;
    }, []);

    return (
        <>
            <FlushBeforeNavigate flushRef={flushRef} />
            <RaurusPageProvider
                {...options}
                key={livePageId}
                pageId={livePageId}
                {...(snapshotForPage === null
                    ? {}
                    : { initialSnapshot: snapshotForPage })}
                registerFlush={registerFlush}
            >
                {children}
            </RaurusPageProvider>
        </>
    );
};

// oxlint-disable-next-line oxc/no-barrel-file -- adapter intentionally re-exports the full @raurus/react client API
export * from "@raurus/react";

export type { RaurusPageSnapshot as RaurusStartPageSnapshot } from "@raurus/react";

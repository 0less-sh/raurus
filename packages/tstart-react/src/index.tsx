"use client";

import {
    createRaurusPagePaths,
    getRaurusPathname,
    normalizePageId,
} from "@raurus/core/page-paths";
import { RaurusPageProvider } from "@raurus/react";
import type { RaurusPageSnapshot } from "@raurus/react";
import { useBlocker, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useCallback, useRef, useState } from "react";

import {
    buildStartPageProviderProps,
    createNavigationBlockerOptions,
    registerFlushRef,
} from "./provider-helpers";
import type { FlushRef, StartProviderOptions } from "./provider-helpers";

const DEFAULT_PAGE_PATHS = createRaurusPagePaths();

const isStringValue = (value: unknown): value is string =>
    typeof value === "string";

export interface RaurusStartProviderProps extends StartProviderOptions {
    /** Serializable snapshot loaded from the TanStack Start root route loader. */
    snapshot: RaurusPageSnapshot;
    children?: ReactNode;
}

const FlushBeforeNavigate = ({ flushRef }: { flushRef: FlushRef }) => {
    useBlocker(createNavigationBlockerOptions(flushRef));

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
}: RaurusStartProviderProps) => {
    const location = useLocation();

    const publicHref: unknown = location.publicHref;
    const locationPathname: unknown = location.pathname;

    let rawPathname = "/";

    if (isStringValue(publicHref)) {
        rawPathname = getRaurusPathname(publicHref);
    } else if (isStringValue(locationPathname)) {
        rawPathname = locationPathname;
    }

    const pagePaths = options.pagePaths ?? DEFAULT_PAGE_PATHS;

    const livePageId = pagePaths.resolvePageId(
        options.locale === undefined
            ? { pathname: rawPathname }
            : { locale: options.locale, pathname: rawPathname }
    );

    const snapshotPageId = normalizePageId(snapshot.pageId);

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
        registerFlushRef(flushRef, flush);
    }, []);

    const pageProviderProps = buildStartPageProviderProps(
        options,
        livePageId,
        snapshotForPage
    );

    return (
        <>
            <FlushBeforeNavigate flushRef={flushRef} />
            <RaurusPageProvider
                key={livePageId}
                {...pageProviderProps}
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

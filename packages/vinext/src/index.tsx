"use client";

import { normalizePathname, RaurusPageProvider } from "@raurus/react";
import type { RaurusPageSnapshot } from "@raurus/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";

import { buildVinextPageProviderProps } from "./provider-helpers";
import type { VinextProviderOptions } from "./provider-helpers";

export interface RaurusVinextProviderProps extends VinextProviderOptions {
    /** Serializable snapshot loaded in a Server Component; omit for client-fetch mode. */
    snapshot?: RaurusPageSnapshot | null;
    children?: ReactNode;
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
}: RaurusVinextProviderProps) => {
    const snapshotPageId =
        snapshot === null ? null : normalizePathname(snapshot.pageId);

    const livePageId = normalizePathname(usePathname());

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

    const pageProviderProps = buildVinextPageProviderProps(
        options,
        livePageId,
        snapshotForPage
    );

    return (
        <RaurusPageProvider key={livePageId} {...pageProviderProps}>
            {children}
        </RaurusPageProvider>
    );
};

// oxlint-disable-next-line oxc/no-barrel-file -- adapter intentionally re-exports the full @raurus/react client API
export * from "@raurus/react";

export type { RaurusPageSnapshot as RaurusVinextPageSnapshot } from "@raurus/react";

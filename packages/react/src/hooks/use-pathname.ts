"use client";

import { normalizePageId } from "@raurus/core/page-paths";
import { getBrowserPathname, subscribePathname } from "@raurus/core/pathname";
import { useCallback, useSyncExternalStore } from "react";

export const normalizePathname = normalizePageId;

const getSnapshot = getBrowserPathname;

const getRootServerSnapshot = () => "/";

/** Returns the normalized browser pathname; an optional server pathname is used during SSR/hydration. */
export const usePathname = (serverPathname?: string) => {
    const getServerSnapshot = useCallback(
        () =>
            serverPathname === undefined
                ? getRootServerSnapshot()
                : normalizePathname(serverPathname),
        [serverPathname]
    );

    return useSyncExternalStore(
        subscribePathname,
        getSnapshot,
        getServerSnapshot
    );
};

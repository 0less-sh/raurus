"use client";

import { useCallback, useSyncExternalStore } from "react";

type PathListener = () => void;

const listeners = new Set<PathListener>();
let installed = false;

const notify = (): void => {
    for (const listener of listeners) {
        listener();
    }
};

const install = (): void => {
    if (installed || typeof window === "undefined") {
        return;
    }

    installed = true;

    const { history } = window;
    const originalPushState = history.pushState.bind(history);
    const originalReplaceState = history.replaceState.bind(history);

    history.pushState = function pushState(...args) {
        originalPushState(...args);
        notify();
    };

    history.replaceState = function replaceState(...args) {
        originalReplaceState(...args);
        notify();
    };

    window.addEventListener("popstate", notify);
    window.addEventListener("hashchange", notify);
};

const subscribe = (listener: PathListener): (() => void) => {
    install();
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};

export const normalizePathname = (pathname: string): string => {
    let decoded = pathname;

    try {
        decoded = decodeURI(pathname);
    } catch {
        decoded = pathname;
    }

    const prefixed = decoded.startsWith("/") ? decoded : `/${decoded}`;
    const trimmed = prefixed.replace(/\/+$/u, "");

    return trimmed.length === 0 ? "/" : trimmed;
};

const getSnapshot = (): string =>
    normalizePathname(
        typeof window === "undefined" ? "/" : window.location.pathname
    );

const getRootServerSnapshot = (): string => "/";

/** Returns the normalized browser pathname; an optional server pathname is used during SSR/hydration. */
export const usePathname = (serverPathname?: string): string => {
    const getServerSnapshot = useCallback(
        () =>
            serverPathname === undefined
                ? getRootServerSnapshot()
                : normalizePathname(serverPathname),
        [serverPathname]
    );

    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
};

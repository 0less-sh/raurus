"use client";

import { useSyncExternalStore } from "react";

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

const normalizePathname = (pathname: string): string => {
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

const getServerSnapshot = (): string => "/";

export const usePathname = (): string =>
    useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

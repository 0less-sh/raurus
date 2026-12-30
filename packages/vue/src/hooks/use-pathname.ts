import { normalizePageId } from "@raurus/core/page-paths";
import { onScopeDispose, shallowRef } from "vue";

type PathListener = () => void;

const listeners = new Set<PathListener>();
let installed = false;

const notify = () => {
    for (const listener of listeners) {
        listener();
    }
};

const install = () => {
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

export const normalizePathname = normalizePageId;

const read = () =>
    normalizePathname(
        typeof window === "undefined" ? "/" : window.location.pathname
    );

/**
 * Reactive normalized browser pathname. An optional server pathname is used
 * for SSR/hydration before the browser store takes over.
 */
export const usePathname = (serverPathname?: string) => {
    const value = shallowRef(
        serverPathname === undefined
            ? read()
            : normalizePathname(serverPathname)
    );

    const listener = () => {
        value.value = read();
    };

    const unsubscribe = () => {
        listeners.delete(listener);
    };

    if (typeof window !== "undefined") {
        install();
        listeners.add(listener);
        onScopeDispose(unsubscribe, true);
    }

    return value;
};

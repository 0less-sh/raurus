import { normalizePageId } from "./page-paths";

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

export const getBrowserPathname = () =>
    normalizePageId(
        typeof window === "undefined" ? "/" : window.location.pathname
    );

export const subscribePathname = (listener: PathListener) => {
    if (typeof window !== "undefined") {
        install();
        listeners.add(listener);
    }

    return () => {
        listeners.delete(listener);
    };
};

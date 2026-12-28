import type {
    RaurusPageProviderProps,
    RaurusPageSnapshot,
    UseRaurusPageOptions,
} from "@raurus/react";
import type { ReactNode } from "react";

export interface StartProviderOptions extends Omit<
    UseRaurusPageOptions,
    "initialSnapshot" | "pageId" | "onDirtyChange" | "blocker" | "registerFlush"
> {
    fallback?: ReactNode;
    errorFallback?: (message: string) => ReactNode;
}

export interface FlushRef {
    current: (() => Promise<void>) | null;
}

export const registerFlushRef = (
    flushRef: FlushRef,
    flush: (() => Promise<void>) | null
) => {
    flushRef.current = flush;
};

export const shouldBlockNavigation = async (flushRef: FlushRef) => {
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
};

export const createNavigationBlockerOptions: (flushRef: FlushRef) => {
    enableBeforeUnload: boolean;
    shouldBlockFn: () => Promise<boolean>;
} = (flushRef) => ({
    enableBeforeUnload: false,
    shouldBlockFn: async () => await shouldBlockNavigation(flushRef),
});

export const buildStartPageProviderProps: (
    options: StartProviderOptions,
    livePageId: string,
    snapshotForPage: RaurusPageSnapshot | null
) => RaurusPageProviderProps = (options, livePageId, snapshotForPage) => {
    const props: RaurusPageProviderProps = {
        ...options,
        pageId: livePageId,
    };

    if (snapshotForPage !== null) {
        props.initialSnapshot = snapshotForPage;
    }

    return props;
};

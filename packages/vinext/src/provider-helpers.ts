import type {
    RaurusPageProviderProps,
    RaurusPageSnapshot,
    UseRaurusPageOptions,
} from "@raurus/react";
import type { ReactNode } from "react";

export interface VinextProviderOptions extends Omit<
    UseRaurusPageOptions,
    "initialSnapshot" | "pageId" | "onDirtyChange" | "blocker"
> {
    fallback?: ReactNode;
    errorFallback?: (message: string) => ReactNode;
}

export const buildVinextPageProviderProps: (
    options: VinextProviderOptions,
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

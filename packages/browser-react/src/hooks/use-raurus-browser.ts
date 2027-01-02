"use client";

import { createBrowserRaurusBinding } from "@raurus/browser";
import type {
    BrowserRaurusBindingOptions,
    BrowserRaurusProviderProps,
} from "@raurus/browser";
import type { Data, SaveStatus } from "@raurus/core";
import { usePathname } from "@raurus/react";
import { useCallback, useEffect, useState } from "react";

export type { BrowserRaurusProviderProps } from "@raurus/browser";

export type UseRaurusBrowserOptions = BrowserRaurusBindingOptions;

export interface UseRaurusBrowserResult {
    ready: boolean;
    placeholders: Map<string, Data> | null;
    providerProps: BrowserRaurusProviderProps;
    /** Pass as `key` to `RaurusProvider` so `clear()` remounts authored JSX content. */
    providerKey: string;
    saveStatus: SaveStatus;
    hasUnpublishedDraft: boolean;
    publishable: boolean;
    flush: () => Promise<void>;
    clear: () => Promise<void>;
}

export const useRaurusBrowser = (options: UseRaurusBrowserOptions = {}) => {
    const pathname = usePathname();

    const [holder, setHolder] = useState(() => {
        const binding = createBrowserRaurusBinding(options);

        return { binding, snapshot: binding.getSnapshot() };
    });

    const { binding, snapshot } = holder;

    useEffect(
        () =>
            binding.subscribe(() => {
                setHolder((previous) => ({
                    binding: previous.binding,
                    snapshot: previous.binding.getSnapshot(),
                }));
            }),
        [binding]
    );

    useEffect(() => {
        binding.sync(pathname, options);
    }, [binding, pathname, options]);

    useEffect(
        () => () => {
            void binding.dispose();
        },
        [binding]
    );

    const flush = useCallback(async () => {
        await binding.flush();
    }, [binding]);

    const clear = useCallback(async () => {
        await binding.clear();
    }, [binding]);

    return {
        ready: snapshot.ready,
        placeholders: snapshot.placeholders,
        providerProps: snapshot.providerProps,
        providerKey: snapshot.providerKey,
        saveStatus: snapshot.saveStatus,
        hasUnpublishedDraft: snapshot.hasUnpublishedDraft,
        publishable: snapshot.publishable,
        flush,
        clear,
    } satisfies UseRaurusBrowserResult;
};

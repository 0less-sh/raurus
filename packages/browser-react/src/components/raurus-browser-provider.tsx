"use client";

import { RaurusProvider } from "@raurus/react";
import { Fragment, createElement } from "react";
import type { ReactNode } from "react";

import { useRaurusBrowser } from "../hooks/use-raurus-browser";
import type { UseRaurusBrowserOptions } from "../hooks/use-raurus-browser";

export interface RaurusBrowserProviderProps extends UseRaurusBrowserOptions {
    children?: ReactNode;
    fallback?: ReactNode;
}

/**
 * Wraps `RaurusProvider` with Browser editing IndexedDB Draft/Published
 * persistence. Use `useRaurusBrowser` directly when you need `clear()` or
 * session state outside the Provider.
 */
export const RaurusBrowserProvider = ({
    children,
    fallback = null,
    ...options
}: RaurusBrowserProviderProps) => {
    const browser = useRaurusBrowser(options);

    if (!browser.ready) {
        return createElement(Fragment, null, fallback);
    }

    return (
        <RaurusProvider key={browser.providerKey} {...browser.providerProps}>
            {children}
        </RaurusProvider>
    );
};

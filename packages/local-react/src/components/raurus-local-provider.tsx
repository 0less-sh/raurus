"use client";

import { RaurusProvider } from "@raurus/react";
import { Fragment, createElement } from "react";
import type { ReactNode } from "react";

import { useRaurusLocal } from "../hooks/use-raurus-local";
import type { UseRaurusLocalOptions } from "../hooks/use-raurus-local";

export interface RaurusLocalProviderProps extends UseRaurusLocalOptions {
    children?: ReactNode;
    fallback?: ReactNode;
}

/**
 * Wraps `RaurusProvider` with Local editing IndexedDB Draft/Published
 * persistence. Use `useRaurusLocal` directly when you need `clear()` or
 * session state outside the Provider.
 */
export const RaurusLocalProvider = ({
    children,
    fallback = null,
    ...options
}: RaurusLocalProviderProps) => {
    const local = useRaurusLocal(options);

    if (!local.ready) {
        return createElement(Fragment, null, fallback);
    }

    return (
        <RaurusProvider key={local.providerKey} {...local.providerProps}>
            {children}
        </RaurusProvider>
    );
};

import { RaurusProvider } from "@raurus/vue";
import { defineComponent, h } from "vue";
import type { VNodeChild } from "vue";

import { useRaurusBrowser } from "../hooks/use-raurus-browser";
import type { UseRaurusBrowserOptions } from "../hooks/use-raurus-browser";

const buildOptions = (props: {
    [K in keyof UseRaurusBrowserOptions]:
        | UseRaurusBrowserOptions[K]
        | undefined;
}) => {
    const options: UseRaurusBrowserOptions = {};

    if (props.pageId !== undefined) {
        options.pageId = props.pageId;
    }

    if (props.pagePaths !== undefined) {
        options.pagePaths = props.pagePaths;
    }

    if (props.locale !== undefined) {
        options.locale = props.locale;
    }

    if (props.canEdit !== undefined) {
        options.canEdit = props.canEdit;
    }

    if (props.debounceMs !== undefined) {
        options.debounceMs = props.debounceMs;
    }

    if (props.store !== undefined) {
        options.store = props.store;
    }

    if (props.databaseName !== undefined) {
        options.databaseName = props.databaseName;
    }

    if (props.indexedDB !== undefined) {
        options.indexedDB = props.indexedDB;
    }

    if (props.maxAssetBytes !== undefined) {
        options.maxAssetBytes = props.maxAssetBytes;
    }

    if (props.allowedImageTypes !== undefined) {
        options.allowedImageTypes = props.allowedImageTypes;
    }

    if (props.hasAdminSurface !== undefined) {
        options.hasAdminSurface = props.hasAdminSurface;
    }

    if (props.drawerHint !== undefined) {
        options.drawerHint = props.drawerHint;
    }

    if (props.onError !== undefined) {
        options.onError = props.onError;
    }

    return options;
};

export interface RaurusBrowserProviderProps extends UseRaurusBrowserOptions {
    fallback?: VNodeChild;
}

const runtimeProps = {
    pageId: { type: String, default: undefined },
    pagePaths: { type: null, default: undefined },
    locale: { type: String, default: undefined },
    canEdit: { type: Boolean, default: undefined },
    debounceMs: { type: Number, default: undefined },
    store: { type: null, default: undefined },
    databaseName: { type: String, default: undefined },
    indexedDB: { type: Object, default: undefined },
    maxAssetBytes: { type: Number, default: undefined },
    allowedImageTypes: { type: Array, default: undefined },
    hasAdminSurface: { type: Boolean, default: undefined },
    drawerHint: { type: String, default: undefined },
    onError: { type: null, default: undefined },
    fallback: { type: null, default: undefined },
} as const;

export const RaurusBrowserProvider =
    defineComponent<RaurusBrowserProviderProps>(
        (props, { slots }) => {
            const browser = useRaurusBrowser(buildOptions(props));

            return () => {
                if (!browser.ready.value) {
                    return props.fallback ?? null;
                }

                return h(
                    RaurusProvider,
                    {
                        key: browser.providerKey.value,
                        ...browser.providerProps.value,
                    },
                    () => slots["default"]?.() ?? []
                );
            };
        },
        {
            name: "RaurusBrowserProvider",
            inheritAttrs: false,
            props: runtimeProps,
        }
    );

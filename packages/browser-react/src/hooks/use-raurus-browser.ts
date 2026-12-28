"use client";

import {
    createBrowserRaurusController,
    DEFAULT_BROWSER_DRAWER_HINT_KEY,
} from "@raurus/browser";
import type {
    BrowserPageStore,
    BrowserRaurusController,
    BrowserRaurusControllerOptions,
} from "@raurus/browser";
import { SAVE_STATUS_ENUM } from "@raurus/core-ui";
import type {
    Data,
    ImageResolver,
    PublishHandler,
    RaurusOptions,
    SaveHandler,
    SaveStatus,
} from "@raurus/core-ui";
import { usePathname } from "@raurus/react";
import {
    createRaurusPagePaths,
    normalizePageId,
    translateRaurusMessage,
} from "@raurus/shared";
import type { RaurusPagePaths, RaurusTranslator } from "@raurus/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface UseRaurusBrowserOptions {
    /** Explicit resolved Page id. Defaults to resolving the current browser pathname. */
    pageId?: string;
    /** Page path policy used to resolve the current pathname and locale. */
    pagePaths?: RaurusPagePaths;
    /** Locale resolved by the application i18n runtime. */
    locale?: string;
    /** Locale-bound Raurus UI copy translator. */
    translator?: RaurusTranslator;
    /** Whether this viewer may edit in this browser. Defaults to true. */
    canEdit?: boolean;
    /** Debounce before autosaving Draft changes. Defaults to 400 ms. */
    debounceMs?: number;
    /** Custom store. Defaults to IndexedDB created with `databaseName`/`indexedDB`. */
    store?: BrowserPageStore;
    /** IndexedDB database name. Defaults to `raurus-browser`. */
    databaseName?: string;
    /** IndexedDB factory override for tests or custom runtimes. */
    indexedDB?: IDBFactory;
    /** Maximum imported image size in bytes. Defaults to 10 MiB. */
    maxAssetBytes?: number;
    /** Accepted image MIME types. Defaults to png, jpeg, webp, gif, and avif. */
    allowedImageTypes?: readonly string[];
    /** Whether the Drawer exposes Dashboard/logout controls. Defaults to false. */
    hasAdminSurface?: boolean;
    /** Drawer hint copy override. Defaults to translated browser storage copy. */
    drawerHint?: string;
    /** Receives load, save, publish, clear, and Browser asset lifecycle errors. */
    onError?: (error: Error) => void;
}

export interface BrowserRaurusProviderProps {
    initialPlaceholders: Map<string, Data>;
    canEdit: boolean;
    hasAdminSurface: boolean;
    drawerHint: string;
    locale?: string;
    translator?: RaurusTranslator;
    saveStatus: SaveStatus;
    publishable: boolean;
    hasUnpublishedDraft: boolean;
    onEditModeChange: (editMode: boolean) => void;
    onPlaceholderChange: NonNullable<RaurusOptions["onPlaceholderChange"]>;
    onSave: SaveHandler;
    onPublish: PublishHandler;
    resolveImage: ImageResolver;
}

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

interface BrowserProviderState {
    loading: boolean;
    placeholders: Map<string, Data> | null;
    saveStatus: SaveStatus;
    hasUnpublishedDraft: boolean;
    publishable: boolean;
}

const INITIAL_STATE: BrowserProviderState = {
    loading: true,
    placeholders: null,
    saveStatus: SAVE_STATUS_ENUM.IDLE,
    hasUnpublishedDraft: false,
    publishable: false,
};

const EMPTY_PLACEHOLDERS = new Map<string, Data>();
const DEFAULT_PAGE_PATHS = createRaurusPagePaths();

export const useRaurusBrowser = (options: UseRaurusBrowserOptions = {}) => {
    const pathname = usePathname();

    const pageId =
        options.pageId === undefined
            ? (options.pagePaths ?? DEFAULT_PAGE_PATHS).resolvePageId(
                  options.locale === undefined
                      ? { pathname }
                      : { locale: options.locale, pathname }
              )
            : normalizePageId(options.pageId);

    const {
        allowedImageTypes,
        databaseName,
        debounceMs,
        indexedDB,
        maxAssetBytes,
        store,
    } = options;

    const canEdit = options.canEdit ?? true;
    const hasAdminSurface = options.hasAdminSurface ?? false;

    const drawerHint =
        options.drawerHint ??
        translateRaurusMessage(
            options.translator,
            DEFAULT_BROWSER_DRAWER_HINT_KEY
        );

    const [state, setState] = useState<BrowserProviderState>(INITIAL_STATE);
    const [providerGeneration, setProviderGeneration] = useState(0);
    const controllerRef = useRef<BrowserRaurusController | null>(null);
    const onErrorRef = useRef(options.onError);

    useEffect(() => {
        onErrorRef.current = options.onError;
    }, [options.onError]);

    useEffect(() => {
        let active = true;
        let controller: BrowserRaurusController | null = null;

        const controllerOptions: BrowserRaurusControllerOptions = {
            pageId,
            onPlaceholdersChange: (placeholders) => {
                if (!active) {
                    return;
                }

                setState((previous) => ({
                    ...previous,
                    loading: false,
                    placeholders,
                }));
            },
            onStateChange: (nextState) => {
                if (!active) {
                    return;
                }

                setState((previous) => ({
                    ...previous,
                    saveStatus: nextState.saveStatus,
                    hasUnpublishedDraft: nextState.hasUnpublishedDraft,
                    publishable: nextState.publishable,
                }));
            },
            onError: (error) => {
                if (!active) {
                    return;
                }

                const handler = onErrorRef.current;

                if (handler === undefined) {
                    console.error("[raurus/browser]", error);

                    return;
                }

                handler(error);
            },
        };

        if (debounceMs !== undefined) {
            controllerOptions.debounceMs = debounceMs;
        }

        if (store !== undefined) {
            controllerOptions.store = store;
        }

        if (databaseName !== undefined) {
            controllerOptions.databaseName = databaseName;
        }

        if (indexedDB !== undefined) {
            controllerOptions.indexedDB = indexedDB;
        }

        if (maxAssetBytes !== undefined) {
            controllerOptions.maxAssetBytes = maxAssetBytes;
        }

        if (allowedImageTypes !== undefined) {
            controllerOptions.allowedImageTypes = allowedImageTypes;
        }

        controller = createBrowserRaurusController(controllerOptions);
        controllerRef.current = controller;

        const initialize = async () => {
            try {
                await controller.initialize();
            } catch (error: unknown) {
                if (!active) {
                    return;
                }

                const normalized =
                    error instanceof Error && error.message.length > 0
                        ? error
                        : new Error("Could not load browser content.");

                const handler = onErrorRef.current;

                if (handler === undefined) {
                    console.error("[raurus/browser]", normalized);
                } else {
                    handler(normalized);
                }

                setState((previous) => ({
                    ...previous,
                    loading: false,
                    placeholders: new Map<string, Data>(),
                }));
            }
        };

        const task = initialize();

        return () => {
            active = false;

            if (controllerRef.current === controller) {
                controllerRef.current = null;
            }

            void task
                .catch(() => false)
                .finally(() => {
                    void controller.dispose().catch(() => false);
                });
        };
    }, [
        pageId,
        store,
        databaseName,
        indexedDB,
        debounceMs,
        maxAssetBytes,
        allowedImageTypes,
    ]);

    const handleEditModeChange = useCallback((editMode: boolean) => {
        controllerRef.current?.handleEditModeChange(editMode);
    }, []);

    const handlePlaceholderChange = useCallback<
        NonNullable<RaurusOptions["onPlaceholderChange"]>
    >((data, details) => {
        controllerRef.current?.handlePlaceholderChange(data, details.reason);
    }, []);

    const handleSave = useCallback<SaveHandler>(async () => {
        await controllerRef.current?.flush();
    }, []);

    const handlePublish = useCallback<PublishHandler>(
        async () =>
            await (controllerRef.current?.publish() ?? Promise.resolve(false)),
        []
    );

    const resolveImage = useCallback<ImageResolver>(async (file) => {
        const controller = controllerRef.current;

        if (controller === null) {
            throw new Error("Browser editing is not ready.");
        }

        return await controller.resolveImage(file);
    }, []);

    const flush = useCallback(async () => {
        await controllerRef.current?.flush();
    }, []);

    const clear = useCallback(async () => {
        const controller = controllerRef.current;

        if (controller === null) {
            throw new Error("Browser editing is not ready.");
        }

        await controller.clear();
        setProviderGeneration((generation) => generation + 1);
    }, []);

    const providerProps = useMemo<BrowserRaurusProviderProps>(() => {
        const props: BrowserRaurusProviderProps = {
            initialPlaceholders: state.placeholders ?? EMPTY_PLACEHOLDERS,
            canEdit,
            hasAdminSurface,
            drawerHint,
            saveStatus: state.saveStatus,
            publishable: state.publishable,
            hasUnpublishedDraft: state.hasUnpublishedDraft,
            onEditModeChange: handleEditModeChange,
            onPlaceholderChange: handlePlaceholderChange,
            onSave: handleSave,
            onPublish: handlePublish,
            resolveImage,
        };

        if (options.locale !== undefined) {
            props.locale = options.locale;
        }

        if (options.translator !== undefined) {
            props.translator = options.translator;
        }

        return props;
    }, [
        state.placeholders,
        state.saveStatus,
        state.publishable,
        state.hasUnpublishedDraft,
        canEdit,
        hasAdminSurface,
        drawerHint,
        options.locale,
        options.translator,
        handleEditModeChange,
        handlePlaceholderChange,
        handleSave,
        handlePublish,
        resolveImage,
    ]);

    return {
        ready: !state.loading && state.placeholders !== null,
        placeholders: state.placeholders,
        providerProps,
        providerKey: `${pageId}:${providerGeneration}`,
        saveStatus: state.saveStatus,
        hasUnpublishedDraft: state.hasUnpublishedDraft,
        publishable: state.publishable,
        flush,
        clear,
    };
};

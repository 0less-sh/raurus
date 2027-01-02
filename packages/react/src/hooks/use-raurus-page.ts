import {
    DEFAULT_ADMIN_PATH,
    DEFAULT_API_PATH,
    DEFAULT_DEBOUNCE_MS,
    createHttpPageStore,
    createPageClient,
    resolvePageTarget,
    trimTrailingSlash,
} from "@raurus/client";
import type {
    HttpPageStoreOptions,
    PageClient,
    PageClientSnapshot,
    PageStore,
} from "@raurus/client";
import type {
    Data,
    ImageResolver,
    RaurusOptions,
    SaveHandler,
    SaveStatus,
} from "@raurus/core";
import { createRaurusPagePaths } from "@raurus/core/page-paths";
import type { RaurusPagePaths } from "@raurus/core/page-paths";
import {
    useCallback,
    useEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from "react";

import { usePathname } from "./use-pathname";

type Fetcher = NonNullable<HttpPageStoreOptions["fetcher"]>;

export type RaurusPageSnapshot = PageClientSnapshot;

const DEFAULT_PAGE_PATHS = createRaurusPagePaths();

export interface UseRaurusPageOptions {
    apiPath?: string;
    adminPath?: string;
    debounceMs?: number;
    fetcher?: Fetcher;
    /** Explicit resolved page id. Defaults to resolving the current browser pathname. */
    pageId?: string;
    /** Page path policy used to resolve the current pathname and locale. */
    pagePaths?: RaurusPagePaths;
    /** Locale resolved by the application i18n runtime for the current Page. */
    locale?: string;
    /** Serializable server snapshot for the initial render. */
    initialSnapshot?: RaurusPageSnapshot | null;
    /** Notifies the caller whether unsaved draft changes are pending. */
    onDirtyChange?: (dirty: boolean) => void;
    /** Lets a router block or flush navigation while draft changes are pending. */
    blocker?: () => Promise<boolean>;
    /** Exposes the flush function so a router can await draft saves before navigating. */
    registerFlush?: (flush: (() => Promise<void>) | null) => void;
}

export interface UseRaurusPageResult {
    pageId: string;
    loading: boolean;
    error: string | null;
    initialPlaceholders: Map<string, Data> | null;
    canEdit: boolean;
    saveStatus: SaveStatus;
    adminPath: string;
    isDirty: boolean;
    /** True when the saved Draft differs from the Published page. */
    hasUnpublishedDraft: boolean;
    flushSave: () => Promise<void>;
    blockNavigation: () => Promise<boolean>;
    handleEditModeChange: (editMode: boolean) => void;
    handlePlaceholderChange: NonNullable<RaurusOptions["onPlaceholderChange"]>;
    handleSelectedChange: NonNullable<RaurusOptions["onSelectedChange"]>;
    handleSave: SaveHandler;
    handlePublish: () => Promise<boolean>;
    resolveImage: ImageResolver;
}

const createClient = (
    store: PageStore,
    pageId: string,
    debounceMs: number,
    snapshot: RaurusPageSnapshot | null,
    onDirtyChange: UseRaurusPageOptions["onDirtyChange"]
) => {
    const clientOptions: Parameters<typeof createPageClient>[0] = {
        store,
        pageId,
        debounceMs,
        initialSnapshot: snapshot,
    };

    if (onDirtyChange !== undefined) {
        clientOptions.onDirtyChange = onDirtyChange;
    }

    return createPageClient(clientOptions);
};

export const useRaurusPage = (options: UseRaurusPageOptions = {}) => {
    const pathname = usePathname();
    const pagePaths = options.pagePaths ?? DEFAULT_PAGE_PATHS;

    const targetOptions: Parameters<typeof resolvePageTarget>[0] = {
        pathname,
        pagePaths,
    };

    if (options.pageId !== undefined) {
        targetOptions.pageId = options.pageId;
    }

    if (options.locale !== undefined) {
        targetOptions.locale = options.locale;
    }

    if (options.initialSnapshot !== undefined) {
        targetOptions.initialSnapshot = options.initialSnapshot;
    }

    const { pageId, snapshot } = resolvePageTarget(targetOptions);

    const apiPath = trimTrailingSlash(options.apiPath ?? DEFAULT_API_PATH);

    const adminPath = trimTrailingSlash(
        options.adminPath ?? DEFAULT_ADMIN_PATH
    );

    const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
    const clientKey = `${pageId}\u0000${apiPath}\u0000${adminPath}\u0000${debounceMs}`;
    const { onDirtyChange } = options;

    const store = useMemo(() => {
        const storeOptions: HttpPageStoreOptions = {
            pageId,
            apiPath,
            adminPath,
        };

        if (options.fetcher !== undefined) {
            storeOptions.fetcher = options.fetcher;
        }

        return createHttpPageStore(storeOptions);
    }, [adminPath, apiPath, options.fetcher, pageId]);

    const [clientHolder, setClientHolder] = useState(() => ({
        key: clientKey,
        client: createClient(
            store,
            pageId,
            debounceMs,
            snapshot,
            onDirtyChange
        ),
    }));

    let client: PageClient = clientHolder.client;

    if (clientHolder.key !== clientKey) {
        client = createClient(
            store,
            pageId,
            debounceMs,
            snapshot,
            onDirtyChange
        );
        setClientHolder({ key: clientKey, client });
    }

    const state = useSyncExternalStore(
        client.subscribe,
        client.getState,
        client.getState
    );

    useEffect(() => {
        client.start();

        return () => {
            client.dispose();
        };
    }, [client]);

    const { registerFlush } = options;

    useEffect(() => {
        registerFlush?.(client.flushSave);

        return () => {
            registerFlush?.(null);
        };
    }, [client, registerFlush]);

    const flushSave = useCallback(async () => {
        await client.flushSave();
    }, [client]);

    const blockNavigation = useCallback(
        async () => await client.blockNavigation(options.blocker),
        [client, options.blocker]
    );

    const handlePlaceholderChange = useCallback<
        NonNullable<RaurusOptions["onPlaceholderChange"]>
    >(
        (data, details) => {
            client.handlePlaceholderChange(data, details);
        },
        [client]
    );

    const handleSelectedChange = useCallback<
        NonNullable<RaurusOptions["onSelectedChange"]>
    >(
        (selected) => {
            client.handleSelectedChange(selected);
        },
        [client]
    );

    const handleSave = useCallback<SaveHandler>(async () => {
        await client.handleSave();
    }, [client]);

    const handlePublish = useCallback(
        async () => await client.handlePublish(),
        [client]
    );

    const resolveImage = useCallback<ImageResolver>(
        async (file) => await client.resolveImage(file),
        [client]
    );

    return {
        pageId,
        loading: state.loading,
        error: state.error,
        initialPlaceholders: state.initialPlaceholders,
        canEdit: state.canEdit,
        saveStatus: state.saveStatus,
        adminPath,
        isDirty: state.isDirty,
        hasUnpublishedDraft: state.hasUnpublishedDraft,
        flushSave,
        blockNavigation,
        handleEditModeChange: client.handleEditModeChange,
        handlePlaceholderChange,
        handleSelectedChange,
        handleSave,
        handlePublish,
        resolveImage,
    };
};

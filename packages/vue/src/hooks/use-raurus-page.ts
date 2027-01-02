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
    PageClientState,
    PageStore,
} from "@raurus/client";
import type { ImageResolver, RaurusOptions, SaveHandler } from "@raurus/core";
import { createRaurusPagePaths } from "@raurus/core/page-paths";
import type { RaurusPagePaths } from "@raurus/core/page-paths";
import { onScopeDispose, shallowRef, watch } from "vue";
import type { ShallowRef } from "vue";

import { usePathname } from "./use-pathname";

type Fetcher = NonNullable<HttpPageStoreOptions["fetcher"]>;

export type RaurusPageSnapshot = PageClientSnapshot;

const DEFAULT_PAGE_PATHS = createRaurusPagePaths();

export interface UseRaurusPageOptions {
    apiPath?: string | undefined;
    adminPath?: string | undefined;
    debounceMs?: number | undefined;
    fetcher?: Fetcher | undefined;
    /** Explicit resolved page id. Defaults to resolving the current browser pathname. */
    pageId?: string | undefined;
    /** Page path policy used to resolve the current pathname and locale. */
    pagePaths?: RaurusPagePaths | undefined;
    /** Locale resolved by the application i18n runtime for the current Page. */
    locale?: string | undefined;
    /** Serializable server snapshot for the initial render. */
    initialSnapshot?: RaurusPageSnapshot | null | undefined;
    /** Notifies the caller whether unsaved draft changes are pending. */
    onDirtyChange?: ((dirty: boolean) => void) | undefined;
    /** Lets a router block or flush navigation while draft changes are pending. */
    blocker?: (() => Promise<boolean>) | undefined;
    /** Exposes the flush function so a router can await draft saves before navigating. */
    registerFlush?: ((flush: (() => Promise<void>) | null) => void) | undefined;
}

export interface UseRaurusPageResult {
    state: ShallowRef<PageClientState>;
    pageId: ShallowRef<string>;
    adminPath: ShallowRef<string>;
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
    onDirtyChange: ((dirty: boolean) => void) | undefined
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

    const pageId = shallowRef("");
    const adminPath = shallowRef("/");

    const state = shallowRef<PageClientState>({
        loading: true,
        error: null,
        initialPlaceholders: null,
        canEdit: false,
        saveStatus: "idle",
        isDirty: false,
        hasUnpublishedDraft: false,
    });

    let client: PageClient | null = null;
    let unsubscribe: (() => void) | null = null;
    const { registerFlush } = options;
    const { onDirtyChange } = options;

    const disposeClient = () => {
        registerFlush?.(null);
        unsubscribe?.();
        unsubscribe = null;
        client?.dispose();
        client = null;
    };

    const syncClient = () => {
        const targetOptions: Parameters<typeof resolvePageTarget>[0] = {
            pathname: pathname.value,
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

        const target = resolvePageTarget(targetOptions);

        pageId.value = target.pageId;
        adminPath.value = trimTrailingSlash(
            options.adminPath ?? DEFAULT_ADMIN_PATH
        );

        const apiPath = trimTrailingSlash(options.apiPath ?? DEFAULT_API_PATH);
        const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;

        const storeOptions: HttpPageStoreOptions = {
            pageId: target.pageId,
            apiPath,
            adminPath: adminPath.value,
        };

        if (options.fetcher !== undefined) {
            storeOptions.fetcher = options.fetcher;
        }

        disposeClient();

        const store = createHttpPageStore(storeOptions);

        const next = createClient(
            store,
            target.pageId,
            debounceMs,
            target.snapshot,
            onDirtyChange
        );

        client = next;
        state.value = next.getState();
        unsubscribe = next.subscribe(() => {
            if (client === next) {
                state.value = next.getState();
            }
        });

        if (registerFlush !== undefined) {
            registerFlush(next.flushSave);
        }

        next.start();
    };

    const stopSync = watch(
        () => [
            pathname.value,
            options.pageId,
            options.pagePaths,
            options.locale,
            options.initialSnapshot,
            options.apiPath,
            options.adminPath,
            options.debounceMs,
            options.fetcher,
        ],
        syncClient,
        { immediate: true }
    );

    onScopeDispose(() => {
        stopSync();
        disposeClient();
    });

    const result: UseRaurusPageResult = {
        state,
        pageId,
        adminPath,
        flushSave: async () => {
            if (client === null) {
                return;
            }

            await client.flushSave();
        },
        blockNavigation: async () =>
            await (client?.blockNavigation(options.blocker) ?? true),
        handleEditModeChange: (editMode) => {
            client?.handleEditModeChange(editMode);
        },
        handlePlaceholderChange: (data, details) => {
            client?.handlePlaceholderChange(data, details);
        },
        handleSelectedChange: (selected) => {
            client?.handleSelectedChange(selected);
        },
        handleSave: async () => {
            if (client === null) {
                return;
            }

            await client.handleSave();
        },
        handlePublish: async () => await (client?.handlePublish() ?? false),
        resolveImage: async (file) => {
            if (client === null) {
                throw new Error("Page client is not ready.");
            }

            return await client.resolveImage(file);
        },
    };

    return result;
};

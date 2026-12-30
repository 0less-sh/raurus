import {
    createBrowserRaurusController,
    DEFAULT_BROWSER_DRAWER_HINT,
} from "@raurus/browser";
import type {
    BrowserPageStore,
    BrowserRaurusController,
    BrowserRaurusControllerOptions,
} from "@raurus/browser";
import { SAVE_STATUS_ENUM } from "@raurus/core";
import type {
    Data,
    ImageResolver,
    PublishHandler,
    RaurusOptions,
    SaveHandler,
    SaveStatus,
} from "@raurus/core";
import {
    createRaurusPagePaths,
    normalizePageId,
} from "@raurus/core/page-paths";
import type { RaurusPagePaths } from "@raurus/core/page-paths";
import { usePathname } from "@raurus/vue";
import { onScopeDispose, ref, shallowRef, watch } from "vue";
import type { Ref } from "vue";

export interface UseRaurusBrowserOptions {
    /** Explicit resolved Page id. Defaults to resolving the current browser pathname. */
    pageId?: string;
    /** Page path policy used to resolve the current pathname and locale. */
    pagePaths?: RaurusPagePaths;
    /** Locale resolved by the application i18n runtime. */
    locale?: string;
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
    /** Drawer hint copy. Defaults to browser storage copy. */
    drawerHint?: string;
    /** Receives load, save, publish, clear, and Browser asset lifecycle errors. */
    onError?: (error: Error) => void;
}

export interface BrowserRaurusProviderProps {
    initialPlaceholders: Map<string, Data>;
    canEdit: boolean;
    hasAdminSurface: boolean;
    drawerHint: string;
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
    ready: Ref<boolean>;
    placeholders: Ref<Map<string, Data> | null>;
    providerProps: Ref<BrowserRaurusProviderProps>;
    /** Bind as `key` on `RaurusProvider` so `clear()` remounts authored content. */
    providerKey: Ref<string>;
    saveStatus: Ref<SaveStatus>;
    hasUnpublishedDraft: Ref<boolean>;
    publishable: Ref<boolean>;
    flush: () => Promise<void>;
    clear: () => Promise<void>;
}

const EMPTY_PLACEHOLDERS = new Map<string, Data>();
const DEFAULT_PAGE_PATHS = createRaurusPagePaths();

export const useRaurusBrowser = (options: UseRaurusBrowserOptions = {}) => {
    const pathname = usePathname();

    const resolvedPageId = () =>
        options.pageId === undefined
            ? (options.pagePaths ?? DEFAULT_PAGE_PATHS).resolvePageId(
                  options.locale === undefined
                      ? { pathname: pathname.value }
                      : { locale: options.locale, pathname: pathname.value }
              )
            : normalizePageId(options.pageId);

    const loading = ref(true);
    const placeholders = shallowRef<Map<string, Data> | null>(null);
    const saveStatus = ref<SaveStatus>(SAVE_STATUS_ENUM.IDLE);
    const hasUnpublishedDraft = ref(false);
    const publishable = ref(false);
    const providerGeneration = ref(0);
    const providerKey = shallowRef("");

    let controller: BrowserRaurusController | null = null;
    let active = false;

    const controllerOptions = () => {
        const result: BrowserRaurusControllerOptions = {
            pageId: resolvedPageId(),
            onPlaceholdersChange: (next) => {
                if (!active) {
                    return;
                }

                loading.value = false;
                placeholders.value = next;
            },
            onStateChange: (next) => {
                if (!active) {
                    return;
                }

                saveStatus.value = next.saveStatus;
                hasUnpublishedDraft.value = next.hasUnpublishedDraft;
                publishable.value = next.publishable;
            },
            onError: (error) => {
                if (!active) {
                    return;
                }

                notifyError(error);
            },
        };

        if (options.debounceMs !== undefined) {
            result.debounceMs = options.debounceMs;
        }

        if (options.store !== undefined) {
            result.store = options.store;
        }

        if (options.databaseName !== undefined) {
            result.databaseName = options.databaseName;
        }

        if (options.indexedDB !== undefined) {
            result.indexedDB = options.indexedDB;
        }

        if (options.maxAssetBytes !== undefined) {
            result.maxAssetBytes = options.maxAssetBytes;
        }

        if (options.allowedImageTypes !== undefined) {
            result.allowedImageTypes = options.allowedImageTypes;
        }

        return result;
    };

    const notifyError = (error: Error) => {
        const handler = options.onError;

        if (handler === undefined) {
            console.error("[raurus/browser]", error);

            return;
        }

        handler(error);
    };

    const stopWatcher = watch(
        () => [
            resolvedPageId(),
            options.store,
            options.databaseName,
            options.indexedDB,
            options.debounceMs,
            options.maxAssetBytes,
            options.allowedImageTypes,
        ],
        () => {
            active = false;
            const previous = controller;

            if (previous !== null) {
                controller = null;
                void previous.dispose().catch(() => false);
            }

            active = true;

            const nextController =
                createBrowserRaurusController(controllerOptions());

            controller = nextController;
            loading.value = true;

            const task = (async () => {
                try {
                    await nextController.initialize();
                } catch (error: unknown) {
                    if (!active) {
                        return;
                    }

                    const normalized =
                        error instanceof Error && error.message.length > 0
                            ? error
                            : new Error("Could not load browser content.");

                    notifyError(normalized);
                    loading.value = false;
                    placeholders.value = new Map<string, Data>();
                }
            })();

            void task.finally(() => {
                if (!active && controller === nextController) {
                    void nextController.dispose().catch(() => false);
                }
            });
        },
        { immediate: true }
    );

    onScopeDispose(() => {
        stopWatcher();
        active = false;
        const previous = controller;
        controller = null;

        if (previous !== null) {
            void previous.dispose().catch(() => false);
        }
    });

    const handleEditModeChange = (editMode: boolean) => {
        controller?.handleEditModeChange(editMode);
    };

    const handlePlaceholderChange: NonNullable<
        RaurusOptions["onPlaceholderChange"]
    > = (data, details) => {
        controller?.handlePlaceholderChange(data, details.reason);
    };

    const handleSave: SaveHandler = async () => {
        await controller?.flush();
    };

    const handlePublish: PublishHandler = async () =>
        await (controller?.publish() ?? Promise.resolve(false));

    const resolveImage: ImageResolver = async (file) => {
        if (controller === null) {
            throw new Error("Browser editing is not ready.");
        }

        return await controller.resolveImage(file);
    };

    const flush = async () => {
        await controller?.flush();
    };

    const clear = async () => {
        if (controller === null) {
            throw new Error("Browser editing is not ready.");
        }

        await controller.clear();
        providerGeneration.value += 1;
    };

    const ready = ref(false);

    const providerProps = shallowRef<BrowserRaurusProviderProps>({
        initialPlaceholders: EMPTY_PLACEHOLDERS,
        canEdit: options.canEdit ?? true,
        hasAdminSurface: options.hasAdminSurface ?? false,
        drawerHint: options.drawerHint ?? DEFAULT_BROWSER_DRAWER_HINT,
        saveStatus: SAVE_STATUS_ENUM.IDLE,
        publishable: false,
        hasUnpublishedDraft: false,
        onEditModeChange: handleEditModeChange,
        onPlaceholderChange: handlePlaceholderChange,
        onSave: handleSave,
        onPublish: handlePublish,
        resolveImage,
    });

    const syncDerived = () => {
        ready.value = !loading.value && placeholders.value !== null;
        providerKey.value = `${resolvedPageId()}:${providerGeneration.value}`;
        providerProps.value = {
            initialPlaceholders: placeholders.value ?? EMPTY_PLACEHOLDERS,
            canEdit: options.canEdit ?? true,
            hasAdminSurface: options.hasAdminSurface ?? false,
            drawerHint: options.drawerHint ?? DEFAULT_BROWSER_DRAWER_HINT,
            saveStatus: saveStatus.value,
            publishable: publishable.value,
            hasUnpublishedDraft: hasUnpublishedDraft.value,
            onEditModeChange: handleEditModeChange,
            onPlaceholderChange: handlePlaceholderChange,
            onSave: handleSave,
            onPublish: handlePublish,
            resolveImage,
        };
    };

    watch(
        [
            loading,
            placeholders,
            saveStatus,
            publishable,
            hasUnpublishedDraft,
            pathname,
            providerGeneration,
        ],
        syncDerived,
        { immediate: true }
    );

    return {
        ready,
        placeholders,
        providerProps,
        providerKey,
        saveStatus,
        hasUnpublishedDraft,
        publishable,
        flush,
        clear,
    } satisfies UseRaurusBrowserResult;
};

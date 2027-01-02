import type {
    Data,
    ImageResolver,
    PublishHandler,
    RaurusApi,
    RaurusOptions,
    SaveHandler,
    SaveStatus,
} from "@raurus/core";
import type { RaurusPagePaths } from "@raurus/core/page-paths";

import type { PlaceholderInput } from "../placeholders/data";
import type { BrowserPageStore } from "../store/types";

export interface BrowserRaurusProviderElement extends HTMLElement {
    api?: RaurusApi;
    canEdit?: boolean;
    onSave?: SaveHandler | undefined;
    onPublish?: PublishHandler | undefined;
    resolveImage?: ImageResolver | undefined;
    saveStatus?: SaveStatus;
    hasUnpublishedDraft?: boolean;
    hasAdminSurface?: boolean;
    drawerHint?: string | undefined;
}

export interface ConnectBrowserRaurusOptions {
    /** Provider element, or a CSS selector matching one. */
    provider: BrowserRaurusProviderElement | string;
    /** Explicit resolved Page id. Defaults to resolving the current location pathname. */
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

export interface BrowserRaurusState {
    saveStatus: SaveStatus;
    hasUnpublishedDraft: boolean;
    publishable: boolean;
}

export interface BrowserRaurusControllerOptions {
    /** Explicit resolved Page id. Defaults to resolving the current location pathname. */
    pageId?: string;
    /** Page path policy used to resolve the current pathname and locale. */
    pagePaths?: RaurusPagePaths;
    /** Locale resolved by the application i18n runtime. */
    locale?: string;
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
    /** Receives load, save, publish, clear, and Browser asset lifecycle errors. */
    onError?: (error: Error) => void;
    /** Called with the Placeholder map the Provider should display. */
    onPlaceholdersChange?: (placeholders: Map<string, Data>) => void;
    /** Called whenever save status or saved/unpublished flags change. */
    onStateChange?: (state: BrowserRaurusState) => void;
}

export interface BrowserRaurusController {
    readonly pageId: string;
    readonly store: BrowserPageStore;
    initialize: () => Promise<void>;
    getState: () => BrowserRaurusState;
    isDirty: () => boolean;
    handlePlaceholderChange: (value: PlaceholderInput, reason?: string) => void;
    handleEditModeChange: (editMode: boolean) => void;
    flush: () => Promise<void>;
    publish: () => Promise<boolean>;
    resolveImage: (file: File) => Promise<string>;
    clear: () => Promise<void>;
    dispose: () => Promise<void>;
}

export interface BrowserRaurusBindingOptions {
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

export interface BrowserRaurusBindingSnapshot {
    ready: boolean;
    placeholders: Map<string, Data> | null;
    providerProps: BrowserRaurusProviderProps;
    /** Pass as Provider `key` so `clear()` remounts authored content. */
    providerKey: string;
    saveStatus: SaveStatus;
    hasUnpublishedDraft: boolean;
    publishable: boolean;
}

export interface BrowserRaurusBinding {
    getSnapshot: () => BrowserRaurusBindingSnapshot;
    subscribe: (listener: () => void) => () => void;
    /** Updates pathname/options and replaces the active controller when Page or store inputs change. */
    sync: (pathname: string, options: BrowserRaurusBindingOptions) => void;
    /** Flushes pending Draft changes and disposes the active controller. */
    dispose: () => Promise<void>;
    flush: () => Promise<void>;
    clear: () => Promise<void>;
}

export interface BrowserRaurusSession {
    readonly pageId: string;
    readonly store: BrowserPageStore;
    /** Persists pending Draft changes immediately. */
    flush: () => Promise<void>;
    /** Clears the Page's Draft/Published values and stored Browser assets. */
    clear: () => Promise<void>;
    /** Flushes, cleans up listeners, revokes object URLs, and closes an owned store. */
    disconnect: () => Promise<void>;
}

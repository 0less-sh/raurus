import type {
    Data,
    ImageResolver,
    PublishHandler,
    RaurusApi,
    SaveHandler,
    SaveStatus,
} from "@raurus/core-ui";

import type { PlaceholderInput } from "../placeholders/data";
import type { LocalPageStore } from "../store/types";

export interface LocalRaurusProviderElement extends HTMLElement {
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

export interface ConnectLocalRaurusOptions {
    /** Provider element, or a CSS selector matching one. */
    provider: LocalRaurusProviderElement | string;
    /** Normalized Page id. Defaults to the current pathname. */
    pageId?: string;
    /** Whether this viewer may edit locally. Defaults to true. */
    canEdit?: boolean;
    /** Debounce before autosaving Draft changes. Defaults to 400 ms. */
    debounceMs?: number;
    /** Custom store. Defaults to IndexedDB created with `databaseName`/`indexedDB`. */
    store?: LocalPageStore;
    /** IndexedDB database name. Defaults to `raurus-local`. */
    databaseName?: string;
    /** IndexedDB factory override for tests or custom runtimes. */
    indexedDB?: IDBFactory;
    /** Maximum imported image size in bytes. Defaults to 10 MiB. */
    maxAssetBytes?: number;
    /** Accepted image MIME types. Defaults to png, jpeg, webp, gif, and avif. */
    allowedImageTypes?: readonly string[];
    /** Whether the Drawer exposes Dashboard/logout controls. Defaults to false. */
    hasAdminSurface?: boolean;
    /** Drawer hint copy. Defaults to local browser-storage copy. */
    drawerHint?: string;
    /** Receives load, save, publish, clear, and Local asset lifecycle errors. */
    onError?: (error: Error) => void;
}

export interface LocalRaurusState {
    saveStatus: SaveStatus;
    hasUnpublishedDraft: boolean;
    publishable: boolean;
}

export interface LocalRaurusControllerOptions {
    /** Normalized Page id. Defaults to the current pathname. */
    pageId?: string;
    /** Debounce before autosaving Draft changes. Defaults to 400 ms. */
    debounceMs?: number;
    /** Custom store. Defaults to IndexedDB created with `databaseName`/`indexedDB`. */
    store?: LocalPageStore;
    /** IndexedDB database name. Defaults to `raurus-local`. */
    databaseName?: string;
    /** IndexedDB factory override for tests or custom runtimes. */
    indexedDB?: IDBFactory;
    /** Maximum imported image size in bytes. Defaults to 10 MiB. */
    maxAssetBytes?: number;
    /** Accepted image MIME types. Defaults to png, jpeg, webp, gif, and avif. */
    allowedImageTypes?: readonly string[];
    /** Receives load, save, publish, clear, and Local asset lifecycle errors. */
    onError?: (error: Error) => void;
    /** Called with the Placeholder map the Provider should display. */
    onPlaceholdersChange?: (placeholders: Map<string, Data>) => void;
    /** Called whenever save status or saved/unpublished flags change. */
    onStateChange?: (state: LocalRaurusState) => void;
}

export interface LocalRaurusController {
    readonly pageId: string;
    readonly store: LocalPageStore;
    initialize: () => Promise<void>;
    getState: () => LocalRaurusState;
    isDirty: () => boolean;
    handlePlaceholderChange: (value: PlaceholderInput, reason?: string) => void;
    handleEditModeChange: (editMode: boolean) => void;
    flush: () => Promise<void>;
    publish: () => Promise<boolean>;
    resolveImage: (file: File) => Promise<string>;
    clear: () => Promise<void>;
    dispose: () => Promise<void>;
}

export interface LocalRaurusSession {
    readonly pageId: string;
    readonly store: LocalPageStore;
    /** Persists pending Draft changes immediately. */
    flush: () => Promise<void>;
    /** Clears the Page's Draft/Published values and stored Local assets. */
    clear: () => Promise<void>;
    /** Flushes, cleans up listeners, revokes object URLs, and closes an owned store. */
    disconnect: () => Promise<void>;
}

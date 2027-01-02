export {
    createCookieLocaleRaurusPagePaths,
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
    normalizePageId,
} from "@raurus/core/page-paths";

export type { RaurusPagePaths } from "@raurus/core/page-paths";

export { BROWSER_ASSET_URL_PREFIX } from "./assets/browser-asset-url";

export { normalizeBrowserPageId } from "./page-id";

export {
    DEFAULT_BROWSER_ALLOWED_IMAGE_TYPES,
    DEFAULT_BROWSER_DEBOUNCE_MS,
    DEFAULT_BROWSER_DRAWER_HINT,
    DEFAULT_BROWSER_MAX_ASSET_BYTES,
    BROWSER_IMAGE_TYPE_ENUM,
} from "./session/constants";

export type { BrowserImageType } from "./session/constants";

export { connectBrowserRaurus } from "./session/connect-browser-raurus";

export { createBrowserRaurusBinding } from "./session/browser-raurus-binding";

export { createBrowserRaurusController } from "./session/browser-raurus-controller";

export { createBrowserPageStore } from "./session/browser-page-store";

export type { BrowserPageStoreAdapterOptions } from "./session/browser-page-store";

export type {
    BrowserRaurusBinding,
    BrowserRaurusBindingOptions,
    BrowserRaurusBindingSnapshot,
    ConnectBrowserRaurusOptions,
    BrowserRaurusController,
    BrowserRaurusControllerOptions,
    BrowserRaurusProviderElement,
    BrowserRaurusProviderProps,
    BrowserRaurusSession,
    BrowserRaurusState,
} from "./session/types";

export { DEFAULT_BROWSER_DATABASE_NAME } from "./store/constants";

export { BrowserStorageError } from "./store/errors";

export { createIndexedDbBrowserStore } from "./store/indexeddb-store";

export type { IndexedDbBrowserStoreOptions } from "./store/indexeddb-store";

export type {
    BrowserAsset,
    BrowserAssetDetails,
    BrowserPageRecord,
    BrowserPageStore,
} from "./store/types";

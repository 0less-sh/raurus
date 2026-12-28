export {
    createCookieLocaleRaurusPagePaths,
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
    createRaurusTranslator,
    createSharedLocaleRaurusPagePaths,
    normalizePageId,
    RAURUS_MESSAGE_KEY_ENUM,
    translateRaurusMessage,
} from "@raurus/shared";

export type { RaurusPagePaths, RaurusTranslator } from "@raurus/shared";

export { BROWSER_ASSET_URL_PREFIX } from "./assets/browser-asset-url";

export { normalizeBrowserPageId } from "./page-id";

export {
    DEFAULT_BROWSER_ALLOWED_IMAGE_TYPES,
    DEFAULT_BROWSER_DEBOUNCE_MS,
    DEFAULT_BROWSER_DRAWER_HINT,
    DEFAULT_BROWSER_DRAWER_HINT_KEY,
    DEFAULT_BROWSER_MAX_ASSET_BYTES,
    BROWSER_IMAGE_TYPE_ENUM,
} from "./session/constants";

export type { BrowserImageType } from "./session/constants";

export { connectBrowserRaurus } from "./session/connect-browser-raurus";

export { createBrowserRaurusController } from "./session/browser-raurus-controller";

export type {
    ConnectBrowserRaurusOptions,
    BrowserRaurusController,
    BrowserRaurusControllerOptions,
    BrowserRaurusProviderElement,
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

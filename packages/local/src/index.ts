export { LOCAL_ASSET_URL_PREFIX } from "./assets/local-asset-url";

export { normalizeLocalPageId } from "./page-id";

export {
    DEFAULT_LOCAL_ALLOWED_IMAGE_TYPES,
    DEFAULT_LOCAL_DEBOUNCE_MS,
    DEFAULT_LOCAL_DRAWER_HINT,
    DEFAULT_LOCAL_MAX_ASSET_BYTES,
    LOCAL_IMAGE_TYPE_ENUM,
} from "./session/constants";

export type { LocalImageType } from "./session/constants";

export { connectLocalRaurus } from "./session/connect-local-raurus";

export { createLocalRaurusController } from "./session/local-raurus-controller";

export type {
    ConnectLocalRaurusOptions,
    LocalRaurusController,
    LocalRaurusControllerOptions,
    LocalRaurusProviderElement,
    LocalRaurusSession,
    LocalRaurusState,
} from "./session/types";

export { DEFAULT_LOCAL_DATABASE_NAME } from "./store/constants";

export { LocalStorageError } from "./store/errors";

export { createIndexedDbLocalStore } from "./store/indexeddb-store";

export type { IndexedDbLocalStoreOptions } from "./store/indexeddb-store";

export type {
    LocalAsset,
    LocalAssetDetails,
    LocalPageRecord,
    LocalPageStore,
} from "./store/types";

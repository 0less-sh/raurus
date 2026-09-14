import type { FAILURE_CODES, METADATA_TYPES } from "@raurus/contract";

export type FailureCode = (typeof FAILURE_CODES)[keyof typeof FAILURE_CODES];

export type PhotoMetadataType = typeof METADATA_TYPES.PHOTO;
export type TextMetadataType = typeof METADATA_TYPES.TEXT;
export type LinkMetadataType = typeof METADATA_TYPES.LINK;

export type RaurusMetadataType = PhotoMetadataType | TextMetadataType | LinkMetadataType;

export type RaurusMetadataPayload =
    | {
          type: PhotoMetadataType;
          assetKey: string;
      }
    | {
          type: TextMetadataType;
          text: string;
      }
    | {
          type: LinkMetadataType;
          text: string;
          link: string;
      };

export type RaurusMetadata = { placeholderId: string } & RaurusMetadataPayload;

export type RaurusMetadataWithPath = RaurusMetadata & { pathname: string };

export interface RuntimeDatabaseAdapterBaseConfig {}

export interface RuntimeStorageAdapterBaseConfig {}

/**
 * Lifecycle contract that every adapter must implement. `init()` is awaited
 * explicitly once at startup by {@link createRuntime}; `close()` releases
 * resources. `checkConnection()` is a health probe — it resolves when healthy
 * and throws an {@link AdapterError} otherwise. It never triggers `init()`.
 */
export interface AdapterLifecycle {
    /**
     * One-time setup (connections, schema migrations, authentication).
     * Idempotent — safe to call more than once. Rejects with an
     * {@link AdapterError} on persistent failures such as bad credentials or
     * unreachable hosts.
     */
    init: () => Promise<void>;

    /**
     * Release resources (connections, file handles, etc.). Idempotent.
     * After `close()`, every other method rejects with an {@link AdapterError}
     * (`CONFIGURATION`). Irreversible — there is no reopen.
     */
    close: () => Promise<void>;

    /**
     * Probe backend health. Resolves (void) when healthy, rejects with an
     * {@link AdapterError} (`CONNECTION`) when not.
     */
    checkConnection: () => Promise<void>;
}

export type RaurusDatabaseAdapterId = `${Lowercase<string>}-database-adapter`;
export type RaurusStorageAdapterId = `${Lowercase<string>}-storage-adapter`;

export interface RuntimeDatabaseAdapter extends AdapterLifecycle {
    id: RaurusDatabaseAdapterId;

    upsertContentMetadata: (placeholderId: string, path: string, payload: RaurusMetadataPayload) => Promise<void>;

    listContentMetadataByPath: (path: string) => Promise<RaurusMetadataWithPath[]>;
}

/**
 * Optional behavior a storage adapter may support. Consumers check these
 * flags — never method presence — before calling the corresponding method.
 * An adapter whose flag is `false` rejects the method with an
 * {@link AdapterError} (`NOT_IMPLEMENTED`).
 */
export interface StorageCapabilities {
    presignedUpload: boolean;
    delete: boolean;
}

export interface RuntimeStorageAdapter extends AdapterLifecycle {
    id: RaurusStorageAdapterId;

    capabilities: StorageCapabilities;

    createPresignedUploadUrl: (assetKey: string) => Promise<{ url: string; headers?: Headers }>;

    deleteAsset: (assetKey: string) => Promise<void>;
}

export type RuntimeDatabaseAdapterFactory<
    Config extends RuntimeDatabaseAdapterBaseConfig = RuntimeDatabaseAdapterBaseConfig,
> = (config: Config) => RuntimeDatabaseAdapter;

export type RuntimeStorageAdapterFactory<
    Config extends RuntimeStorageAdapterBaseConfig = RuntimeStorageAdapterBaseConfig,
> = (config: Config) => RuntimeStorageAdapter;

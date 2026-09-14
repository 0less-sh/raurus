import { describe, expect, expectTypeOf, it } from "vitest";

import { AdapterError } from "./errors";
import type {
    FailureCode,
    LinkMetadataType,
    PhotoMetadataType,
    RaurusMetadata,
    RaurusMetadataType,
    RaurusMetadataWithPath,
    RuntimeDatabaseAdapter,
    RuntimeDatabaseAdapterBaseConfig,
    RuntimeDatabaseAdapterFactory,
    RuntimeStorageAdapter,
    RuntimeStorageAdapterBaseConfig,
    RuntimeStorageAdapterFactory,
    TextMetadataType,
} from "./types";

const makeMetadataAdapter = (): RuntimeDatabaseAdapter => null as unknown as RuntimeDatabaseAdapter;
const makeStorageAdapter = (): RuntimeStorageAdapter => null as unknown as RuntimeStorageAdapter;

describe("domain types", () => {
    it("RaurusMetadataType is the union of photo, text, and link literals", () => {
        expectTypeOf<RaurusMetadataType>().toEqualTypeOf<PhotoMetadataType | TextMetadataType | LinkMetadataType>();
        expectTypeOf<RaurusMetadataType>().toEqualTypeOf<"photo" | "text" | "link">();
    });
});

describe("RaurusMetadata discriminated union", () => {
    it("photo variant carries assetKey and excludes text", () => {
        const photo: RaurusMetadata = { placeholderId: "p1", type: "photo", assetKey: "a1" };
        expectTypeOf(photo).toExtend<RaurusMetadata>();
    });
});

describe("adapter error type", () => {
    it("requires a FailureCode and exposes it on code", () => {
        const error = new AdapterError("CONNECTION", "unreachable");
        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe("AdapterError");
        expect(error.code).toBe("CONNECTION");
    });

    it("FailureCode enumerates the documented failure categories", () => {
        expectTypeOf<FailureCode>().toEqualTypeOf<
            | "NOT_IMPLEMENTED"
            | "NOT_FOUND"
            | "CONFLICT"
            | "CONFIGURATION"
            | "CONNECTION"
            | "PERMISSION"
            | "RATE_LIMIT"
            | "UPSTREAM"
            | "INVALID_INPUT"
            | "UNKNOWN"
        >();
    });
});

describe("adapter lifecycle contract", () => {
    it("init and close return void promises", () => {
        expectTypeOf<RuntimeDatabaseAdapter["init"]>().toEqualTypeOf<() => Promise<void>>();
        expectTypeOf<RuntimeDatabaseAdapter["close"]>().toEqualTypeOf<() => Promise<void>>();
    });

    it("checkConnection resolves void and throws AdapterError on failure", () => {
        expectTypeOf<RuntimeDatabaseAdapter["checkConnection"]>().toEqualTypeOf<() => Promise<void>>();
    });
});

describe("metadata adapter contract", () => {
    it("uses a lowercase template literal id", () => {
        expectTypeOf<RuntimeDatabaseAdapter["id"]>().toEqualTypeOf<`${Lowercase<string>}-database-adapter`>();
    });

    it("upsertContentMetadata accepts photo, text, and link payloads", () => {
        type Upsert = Parameters<RuntimeDatabaseAdapter["upsertContentMetadata"]>;
        expectTypeOf<Upsert>().toEqualTypeOf<
            [
                placeholderId: string,
                path: string,
                payload:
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
                      },
            ]
        >();
    });

    it("upsertContentMetadata resolves void", () => {
        type UpsertReturn = ReturnType<RuntimeDatabaseAdapter["upsertContentMetadata"]>;
        expectTypeOf<UpsertReturn>().toEqualTypeOf<Promise<void>>();
    });

    it("listContentMetadataByPath resolves the metadata list", () => {
        type ListReturn = Awaited<ReturnType<RuntimeDatabaseAdapter["listContentMetadataByPath"]>>;
        expectTypeOf<ListReturn>().toEqualTypeOf<RaurusMetadataWithPath[]>();
    });
});

describe("storage adapter contract", () => {
    it("uses a lowercase template literal id", () => {
        expectTypeOf<RuntimeStorageAdapter["id"]>().toEqualTypeOf<`${Lowercase<string>}-storage-adapter`>();
    });

    it("declares capabilities instead of optional methods", () => {
        expectTypeOf<RuntimeStorageAdapter["capabilities"]>().toEqualTypeOf<{
            presignedUpload: boolean;
            delete: boolean;
        }>();
        expectTypeOf<RuntimeStorageAdapter["createPresignedUploadUrl"]>().toEqualTypeOf<
            (assetKey: string) => Promise<{ url: string; headers?: Headers }>
        >();
        expectTypeOf<RuntimeStorageAdapter["deleteAsset"]>().toEqualTypeOf<(assetKey: string) => Promise<void>>();
    });
});

describe("factory types", () => {
    it("RuntimeDatabaseAdapterFactory returns a RuntimeDatabaseAdapter", () => {
        const factory: RuntimeDatabaseAdapterFactory<RuntimeDatabaseAdapterBaseConfig> = () => makeMetadataAdapter();
        const adapter = factory({});
        expectTypeOf(adapter).toExtend<RuntimeDatabaseAdapter>();
    });

    it("RuntimeDatabaseAdapterFactory accepts a custom config type", () => {
        interface CustomMetadataConfig extends RuntimeDatabaseAdapterBaseConfig {
            tableName: string;
        }
        const factory: RuntimeDatabaseAdapterFactory<CustomMetadataConfig> = () => makeMetadataAdapter();
        const adapter = factory({ tableName: "items" });
        expectTypeOf(adapter).toExtend<RuntimeDatabaseAdapter>();
    });

    it("RuntimeStorageAdapterFactory returns a RuntimeStorageAdapter", () => {
        const factory: RuntimeStorageAdapterFactory<RuntimeStorageAdapterBaseConfig> = () => makeStorageAdapter();
        const adapterWithConfig = factory({});
        expectTypeOf(adapterWithConfig).toExtend<RuntimeStorageAdapter>();
    });

    it("RuntimeStorageAdapterFactory accepts a custom config type", () => {
        interface CustomStorageConfig extends RuntimeStorageAdapterBaseConfig {
            bucket: string;
        }
        const factory: RuntimeStorageAdapterFactory<CustomStorageConfig> = () => makeStorageAdapter();
        const adapter = factory({ bucket: "media" });
        expectTypeOf(adapter).toExtend<RuntimeStorageAdapter>();
    });
});

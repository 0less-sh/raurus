import { ORPCError, implement } from "@orpc/server";
import { contracts } from "@raurus/contract";

import { AdapterError } from "@/core/errors";
import type { RuntimeDatabaseAdapter, RuntimeStorageAdapter } from "@/core/types";
import { log } from "@/runtime/utils";

import { failureCodeToStatus } from "./models";

// ---------------------------------------------------------------------------
// Context type — adapters threaded to every procedure via .$context()
// ---------------------------------------------------------------------------

export interface ServerContext {
    db: RuntimeDatabaseAdapter;
    storage: RuntimeStorageAdapter;
}

// ---------------------------------------------------------------------------
// Implementer — wraps the shared contracts, expects ServerContext
// ---------------------------------------------------------------------------

const base = implement(contracts).$context<ServerContext>();

function toORPCError(error: unknown, fallbackName: string): never {
    if (error instanceof AdapterError) {
        if (error.code === "NOT_FOUND") {
            throw new ORPCError("NOT_FOUND", {
                status: failureCodeToStatus(error.code),
                data: { name: fallbackName },
            });
        }
        throw new ORPCError("NOT_IMPLEMENTED", {
            status: failureCodeToStatus(error.code),
            message: "Error",
            data: { name: fallbackName },
        });
    }
    throw error;
}

function requireCapability(
    storage: RuntimeStorageAdapter,
    capability: keyof RuntimeStorageAdapter["capabilities"],
    method: string
): void {
    if (!storage.capabilities[capability]) {
        log.warning("Storage adapter does not support capability", {
            adapterId: storage.id,
            capability,
        });
        throw new ORPCError("NOT_IMPLEMENTED", {
            status: 501,
            data: { name: `Storage adapter does not support ${method}` },
        });
    }
}

// ---------------------------------------------------------------------------
// Procedure implementations
// ---------------------------------------------------------------------------

// -- upsertMetadata ---------------------------------------------------------

const upsertMetadata = base.upsertMetadata.handler(
    async ({ input: { body, pathname, placeholder_id }, context: { db } }) => {
        log.debug("Metadata upsert requested", { placeholder_id, pathname });

        try {
            await db.upsertContentMetadata(placeholder_id, pathname, body);
        } catch (error) {
            log.error("Failed to upsert metadata", {
                placeholder_id,
                error: error instanceof Error ? error.message : String(error),
            });
            toORPCError(error, "Failed to upsert metadata");
        }

        log.debug("Metadata upserted", { placeholder_id });
        return { message: "OK" as const };
    }
);

// -- getPresignedUploadUrl ---------------------------------------------------

const getPresignedUploadUrl = base.getPresignedUploadUrl.handler(
    async ({ input: { assetKey }, context: { storage } }) => {
        log.debug("Presigned URL requested", { asset_key: assetKey });

        requireCapability(storage, "presignedUpload", "createPresignedUploadUrl");

        try {
            const { url } = await storage.createPresignedUploadUrl(assetKey);
            log.debug("Presigned URL created", { assetKey });
            return {
                message: "OK" as const,
                data: { url },
            };
        } catch (error) {
            log.error("Failed to create presigned URL", {
                asset_key: assetKey,
                error: error instanceof Error ? error.message : String(error),
            });
            toORPCError(error, "Failed to create presigned URL");
        }
    }
);

// -- deleteAsset -------------------------------------------------------------

const deleteAsset = base.deleteAsset.handler(async ({ input: { assetKey }, context: { storage } }) => {
    log.debug("Delete asset requested", { assetKey });

    requireCapability(storage, "delete", "deleteAsset");

    try {
        await storage.deleteAsset(assetKey);
    } catch (error) {
        log.error("Failed to delete asset", {
            assetKey,
            error: error instanceof Error ? error.message : String(error),
        });
        toORPCError(error, "Failed to delete asset");
    }

    log.debug("Asset deleted", { assetKey });
    return { message: "OK" as const };
});

// -- listMetadataByPathname --------------------------------------------------

const listMetadataByPathname = base.listMetadataByPathname.handler(async ({ input: { pathname }, context: { db } }) => {
    log.debug("List metadata requested", { pathname });

    try {
        const data = await db.listContentMetadataByPath(pathname);
        log.debug("Metadata listed", { pathname, count: data.length });
        return { message: "OK" as const, data };
    } catch (error) {
        log.error("Failed to list metadata", {
            pathname,
            error: error instanceof Error ? error.message : String(error),
        });
        toORPCError(error, "Failed to list metadata by pathname");
    }
});

// ---------------------------------------------------------------------------
// Router — plain object matching the contract shape
// ---------------------------------------------------------------------------

export const router = {
    upsertMetadata,
    getPresignedUploadUrl,
    deleteAsset,
    listMetadataByPathname,
};

export type Router = typeof router;

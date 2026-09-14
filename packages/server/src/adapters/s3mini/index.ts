import { S3mini } from "s3mini";
import type { S3Config } from "s3mini";

import { AdapterError } from "@/core/errors";
import type { RuntimeStorageAdapter, RuntimeStorageAdapterBaseConfig } from "@/core/types";
import { getLogger } from "@/logger";

const log = getLogger("server", "s3mini");

export interface S3MiniStorageAdapterOptions extends RuntimeStorageAdapterBaseConfig {
    s3Config: S3Config;
}

export function s3MiniStorageAdapter(options: S3MiniStorageAdapterOptions): RuntimeStorageAdapter {
    if (!options) {
        throw new AdapterError("CONFIGURATION", "S3MiniStorageAdapter requires configuration options.");
    }

    const client = new S3mini(options.s3Config);
    let closed = false;

    const throwIfClosed = (method: string): void => {
        if (closed) {
            throw new AdapterError("CONFIGURATION", `s3mini adapter is closed (called ${method} after close())`);
        }
    };

    return {
        id: "s3-mini-storage-adapter",
        capabilities: { presignedUpload: true, delete: true },

        async init() {
            throwIfClosed("init()");
            // s3mini is stateless — no setup required.
        },

        async close() {
            closed = true;
            // s3mini holds no persistent connections.
        },

        async checkConnection() {
            throwIfClosed("checkConnection()");
            try {
                const ok = await client.bucketExists();
                if (!ok) {
                    throw new AdapterError(
                        "CONNECTION",
                        "S3mini storage connection check failed: bucket does not exist"
                    );
                }
                log.info("S3mini storage connection check succeeded");
            } catch (error) {
                if (error instanceof AdapterError) {
                    log.error("S3mini storage connection check failed", { message: error.message });
                    throw error;
                }
                const message = error instanceof Error ? error.message : "Unknown error";
                log.error("S3mini storage connection check failed", { message });
                throw new AdapterError("CONNECTION", "S3mini storage connection check failed", { cause: error });
            }
        },

        async createPresignedUploadUrl(assetKey) {
            throwIfClosed("createPresignedUploadUrl()");
            try {
                const url = await client.getPresignedUrl("PUT", assetKey);
                log.info("Generated presigned upload URL", { assetKey });
                return { url };
            } catch (error) {
                const message = error instanceof Error ? error.message : "Unknown error";
                log.error("Failed to create presigned upload URL", { message });
                throw new AdapterError("UPSTREAM", "Failed to create presigned upload URL", { cause: error });
            }
        },

        async deleteAsset(assetKey) {
            throwIfClosed("deleteAsset()");
            try {
                const deleted = await client.deleteObject(assetKey);
                if (!deleted) {
                    log.warning("Delete asset returned false (object may not exist)", { assetKey });
                    throw new AdapterError("NOT_FOUND", `Object not found: ${assetKey}`);
                }
                log.info("Deleted asset", { assetKey });
            } catch (error) {
                if (error instanceof AdapterError) {
                    throw error;
                }
                const message = error instanceof Error ? error.message : "Unknown error";
                log.error("Failed to delete asset", { assetKey, message });
                throw new AdapterError("UPSTREAM", "Failed to delete asset", { cause: error });
            }
        },
    };
}

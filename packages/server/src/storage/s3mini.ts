import { S3mini } from "s3mini";
import type { S3Config } from "s3mini";

import { UPLOAD_METHOD_ENUM } from "./constants";
import type { CreateUploadUrlInput, ObjectStorage } from "./types";

export interface S3miniStorageConfig extends S3Config {
    /** Base URL serving objects directly, e.g. an R2 custom domain or CloudFront. */
    publicBaseUrl?: string;
}

const normalizeBaseUrl = (value: string) => value.replace(/\/+$/u, "");

const joinPublicUrl = (base: string, key: string) =>
    `${base}/${key.replace(/^\/+/u, "")}`;

export const s3miniStorage = (config: S3miniStorageConfig) => {
    const { publicBaseUrl, ...s3Config } = config;
    const client = new S3mini(s3Config);

    const publicBase =
        publicBaseUrl === undefined ? null : normalizeBaseUrl(publicBaseUrl);

    const storage: ObjectStorage = {
        createUploadUrl: async (input: CreateUploadUrlInput) => {
            const url = await client.getPresignedUrl(
                UPLOAD_METHOD_ENUM.PUT,
                input.key,
                input.expiresIn,
                {},
                { "Content-Type": input.contentType }
            );

            return {
                method: UPLOAD_METHOD_ENUM.PUT,
                url,
                headers: { "Content-Type": input.contentType },
                expiresAt: new Date(
                    Date.now() + input.expiresIn * 1000
                ).toISOString(),
            };
        },

        headObject: async (key: string) => {
            const exists = await client.objectExists(key);

            if (exists !== true) {
                return null;
            }

            const size = await client.getContentLength(key);

            return { size };
        },

        getObject: async (key: string) => {
            const response = await client.getObjectResponse(key);

            if (response === null) {
                return null;
            }

            const contentLengthHeader = response.headers.get("content-length");

            const contentLength =
                contentLengthHeader === null
                    ? null
                    : Number(contentLengthHeader);

            return {
                body: response.body,
                contentType: response.headers.get("content-type"),
                contentLength:
                    contentLength !== null && Number.isFinite(contentLength)
                        ? contentLength
                        : null,
                etag: response.headers.get("etag"),
            };
        },

        deleteObject: async (key: string) => {
            await client.deleteObject(key);
        },
    };

    if (publicBase === null) {
        return storage;
    }

    return {
        ...storage,
        publicUrl: (key: string) => joinPublicUrl(publicBase, key),
    };
};

export interface R2StorageConfig {
    accountId: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    publicBaseUrl?: string;
    fetch?: typeof fetch;
}

/**
 * Cloudflare R2 preset for `s3miniStorage`. R2 uses region `auto` and a
 * bucket-scoped endpoint.
 */
export const r2Storage = (config: R2StorageConfig) => {
    const { accountId, bucket, publicBaseUrl, ...credentials } = config;
    const endpoint = `https://${accountId}.r2.cloudflarestorage.com/${bucket}`;

    const storageConfig: S3miniStorageConfig = {
        ...credentials,
        endpoint,
        region: "auto",
    };

    if (publicBaseUrl !== undefined) {
        storageConfig.publicBaseUrl = publicBaseUrl;
    }

    return s3miniStorage(storageConfig);
};

export interface S3StorageConfig {
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    publicBaseUrl?: string;
    /** Overrides the default virtual-hosted bucket endpoint. */
    endpoint?: string;
    fetch?: typeof fetch;
}

/**
 * Amazon S3 preset for `s3miniStorage`. Uses the virtual-hosted bucket endpoint
 * unless `endpoint` is provided.
 */
export const s3Storage = (config: S3StorageConfig) => {
    const { bucket, region, endpoint, publicBaseUrl, ...credentials } = config;

    const resolvedEndpoint =
        endpoint ?? `https://${bucket}.s3.${region}.amazonaws.com`;

    const storageConfig: S3miniStorageConfig = {
        ...credentials,
        endpoint: resolvedEndpoint,
        region,
    };

    if (publicBaseUrl !== undefined) {
        storageConfig.publicBaseUrl = publicBaseUrl;
    }

    return s3miniStorage(storageConfig);
};

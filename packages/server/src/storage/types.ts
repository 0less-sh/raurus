import type { UploadMethod } from "../constants";

export interface CreateUploadUrlInput {
    key: string;
    contentType: string;
    expiresIn: number;
    /** Mount path for direct upload URLs. Local adapters use it; object storage ignores it. */
    uploadPath?: string;
}

export interface UploadTarget {
    method: UploadMethod;
    url: string;
    headers: Record<string, string>;
    expiresAt: string;
}

export interface ObjectHead {
    size: number;
}

export interface StoredObject {
    body: ReadableStream<Uint8Array> | null;
    contentType: string | null;
    contentLength: number | null;
    etag: string | null;
}

export interface ObjectStorage {
    createUploadUrl: (input: CreateUploadUrlInput) => Promise<UploadTarget>;
    headObject: (key: string) => Promise<ObjectHead | null>;
    getObject: (key: string) => Promise<StoredObject | null>;
    deleteObject: (key: string) => Promise<void>;
    /** Present when objects can be served directly through a public bucket/CDN. */
    publicUrl?: (key: string) => string | null;
}

export interface PublicUrlObjectStorage extends ObjectStorage {
    publicUrl: (key: string) => string | null;
}

export interface UploadRequestOptions {
    /** Absolute mount path resolved from the server `path` and `upload.path`. */
    uploadPath: string;
    /** Maximum accepted upload size in bytes. Matches `upload.maxBytes`. */
    maxBytes: number;
}

/**
 * Storage that fulfills direct upload requests itself (local filesystem dev
 * storage). The server calls `handleUploadRequest` before routing API requests.
 */
export interface UploadHandlingStorage extends ObjectStorage {
    handleUploadRequest: (
        request: Request,
        options: UploadRequestOptions
    ) => Promise<Response | null>;
}

export const isUploadHandlingStorage = (
    storage: ObjectStorage
): storage is UploadHandlingStorage =>
    typeof (storage as Partial<UploadHandlingStorage>).handleUploadRequest ===
    "function";

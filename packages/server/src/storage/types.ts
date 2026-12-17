export interface CreateUploadUrlInput {
    key: string;
    contentType: string;
    expiresIn: number;
}

export interface UploadTarget {
    method: "PUT";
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

import type {
    CreateUploadUrlInput,
    ObjectHead,
    StoredObject,
    UploadHandlingStorage,
    UploadRequestOptions,
    UploadTarget,
} from "./types";

const DEFAULT_UPLOAD_PATH = "/_raurus/api/uploads";

const CONTENT_TYPES: Record<string, string> = {
    ".avif": "image/avif",
    ".gif": "image/gif",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
};

export interface R2ObjectBodyLike {
    body: ReadableStream<Uint8Array>;
    size: number;
    etag: string;
    httpMetadata?: { contentType?: string | undefined } | undefined;
}

export interface R2BucketLike {
    head: (key: string) => Promise<{ size: number } | null>;
    get: (key: string) => Promise<R2ObjectBodyLike | null>;
    put: (
        key: string,
        value: Uint8Array<ArrayBuffer>,
        options?: { httpMetadata?: { contentType: string } }
    ) => Promise<unknown>;
    delete: (key: string) => Promise<unknown>;
}

export interface R2BucketStorageOptions {
    /** Cloudflare R2 bucket binding (`env.BUCKET`). */
    bucket: R2BucketLike;
    /** Secret used to sign direct upload URLs. */
    signingSecret: string;
}

const normalizePath = (value: string): `/${string}` => {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
        throw new TypeError("uploadPath must not be empty.");
    }

    const prefixed = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    const normalized = prefixed.replace(/\/+$/u, "");
    return `/${normalized.replace(/^\/+/u, "")}`;
};

const encodeKey = (key: string): string =>
    key.split("/").map(encodeURIComponent).join("/");

const isValidKey = (key: string): boolean => {
    if (key.length === 0) {
        return false;
    }

    return !key
        .split("/")
        .some(
            (segment) =>
                segment.length === 0 || segment === "." || segment === ".."
        );
};

const contentTypeForKey = (key: string): string => {
    const dot = key.lastIndexOf(".");
    const extension = dot === -1 ? "" : key.slice(dot).toLowerCase();
    return CONTENT_TYPES[extension] ?? "application/octet-stream";
};

const signaturePayload = (
    key: string,
    contentType: string,
    expiresAt: number
): string => `${key}\n${contentType}\n${expiresAt}`;

const encoder = new TextEncoder();

const bytesToHex = (bytes: ArrayBuffer): string => {
    let hex = "";
    for (const byte of new Uint8Array(bytes)) {
        hex += byte.toString(16).padStart(2, "0");
    }
    return hex;
};

const hexToBytes = (hex: string): Uint8Array<ArrayBuffer> | null => {
    if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/iu.test(hex)) {
        return null;
    }

    const bytes = new Uint8Array(hex.length / 2);
    for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    }
    return bytes;
};

/**
 * Cloudflare R2 bucket binding storage. Fulfills direct upload PUTs itself
 * under `uploadPath` using HMAC-signed short-lived URLs, so uploads stay
 * same-origin and need no R2 S3 credentials or bucket CORS rules.
 */
export const r2BucketStorage = (
    options: R2BucketStorageOptions
): UploadHandlingStorage => {
    if (options.signingSecret.trim().length === 0) {
        throw new TypeError("signingSecret must not be empty.");
    }

    const { bucket, signingSecret } = options;

    let signingKey: Promise<CryptoKey> | undefined;
    const getSigningKey = async (): Promise<CryptoKey> => {
        signingKey ??= globalThis.crypto.subtle.importKey(
            "raw",
            encoder.encode(signingSecret),
            { name: "HMAC", hash: "SHA-256" },
            false,
            ["sign", "verify"]
        );
        return await signingKey;
    };

    const sign = async (payload: string): Promise<string> => {
        const key = await getSigningKey();
        const signature = await globalThis.crypto.subtle.sign(
            "HMAC",
            key,
            encoder.encode(payload)
        );
        return bytesToHex(signature);
    };

    return {
        createUploadUrl: async (
            input: CreateUploadUrlInput
        ): Promise<UploadTarget> => {
            const expiresAt = Date.now() + input.expiresIn * 1000;
            const signature = await sign(
                signaturePayload(input.key, input.contentType, expiresAt)
            );
            const uploadPath = normalizePath(
                input.uploadPath ?? DEFAULT_UPLOAD_PATH
            );
            const url = `${uploadPath}/${encodeKey(input.key)}?expires=${expiresAt}&signature=${signature}`;

            return {
                method: "PUT",
                url,
                headers: { "Content-Type": input.contentType },
                expiresAt: new Date(expiresAt).toISOString(),
            };
        },

        headObject: async (key: string): Promise<ObjectHead | null> => {
            if (!isValidKey(key)) {
                return null;
            }

            const object = await bucket.head(key);
            return object === null ? null : { size: object.size };
        },

        getObject: async (key: string): Promise<StoredObject | null> => {
            if (!isValidKey(key)) {
                return null;
            }

            const object = await bucket.get(key);
            if (object === null) {
                return null;
            }

            return {
                body: object.body,
                contentType:
                    object.httpMetadata?.contentType ?? contentTypeForKey(key),
                contentLength: object.size,
                etag: object.etag,
            };
        },

        deleteObject: async (key: string): Promise<void> => {
            if (!isValidKey(key)) {
                return;
            }

            await bucket.delete(key);
        },

        handleUploadRequest: async (
            request: Request,
            uploadOptions: UploadRequestOptions
        ): Promise<Response | null> => {
            const url = new URL(request.url);
            const uploadPath = normalizePath(uploadOptions.uploadPath);
            const prefix = `${uploadPath}/`;
            if (!url.pathname.startsWith(prefix)) {
                return null;
            }

            if (request.method !== "PUT") {
                return new Response("Method not allowed.", {
                    status: 405,
                    headers: { allow: "PUT" },
                });
            }

            let key: string;
            try {
                key = url.pathname
                    .slice(prefix.length)
                    .split("/")
                    .map(decodeURIComponent)
                    .join("/");
            } catch {
                return new Response("Invalid object key.", { status: 400 });
            }

            if (!isValidKey(key)) {
                return new Response("Invalid object key.", { status: 400 });
            }

            const expiresAt = Number(url.searchParams.get("expires"));
            if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
                return new Response("Upload URL expired.", { status: 403 });
            }

            const contentType = request.headers.get("content-type") ?? "";
            const signature = url.searchParams.get("signature");
            const signatureBytes =
                signature === null ? null : hexToBytes(signature);
            const payloadBytes = encoder.encode(
                signaturePayload(key, contentType, expiresAt)
            );
            const valid =
                signatureBytes !== null &&
                (await globalThis.crypto.subtle.verify(
                    "HMAC",
                    await getSigningKey(),
                    signatureBytes,
                    payloadBytes
                ));
            if (!valid) {
                return new Response("Invalid upload signature.", {
                    status: 403,
                });
            }

            const declaredSize = Number(request.headers.get("content-length"));
            if (
                Number.isFinite(declaredSize) &&
                declaredSize > uploadOptions.maxBytes
            ) {
                return new Response(
                    "Uploaded file exceeds the upload size limit.",
                    { status: 413 }
                );
            }

            const bytes = new Uint8Array(await request.arrayBuffer());
            if (bytes.byteLength > uploadOptions.maxBytes) {
                return new Response(
                    "Uploaded file exceeds the upload size limit.",
                    { status: 413 }
                );
            }

            await bucket.put(key, bytes, { httpMetadata: { contentType } });
            return new Response(null, { status: 204 });
        },
    };
};

import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";

import type {
    CreateUploadUrlInput,
    ObjectHead,
    ObjectStorage,
    StoredObject,
    UploadTarget,
} from "@raurus/server";

export interface LocalStorageOptions {
    /** Directory where uploaded objects are stored. */
    directory: string;
    /** Path prefix that serves signed uploads. Default "/api/raurus/uploads". */
    uploadPath?: string;
    /** Secret used to sign upload URLs. Random per process by default. */
    signingSecret?: string;
    /** Maximum accepted upload size in bytes. Default 10 MiB. */
    maxBytes?: number;
}

export interface LocalStorage extends ObjectStorage {
    /**
     * Handles signed PUT uploads created by `createUploadUrl`. Returns null for
     * unrelated requests so they can be forwarded to the Raurus handler.
     */
    handleUploadRequest: (request: Request) => Promise<Response | null>;
}

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

const CONTENT_TYPES: Record<string, string> = {
    ".avif": "image/avif",
    ".gif": "image/gif",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
};

const normalizePath = (path: string): string => {
    const prefixed = path.startsWith("/") ? path : `/${path}`;
    return prefixed.replace(/\/+$/u, "");
};

const encodeKey = (key: string): string =>
    key.split("/").map(encodeURIComponent).join("/");

const resolveObjectPath = (root: string, key: string): string | null => {
    if (key.length === 0) {
        return null;
    }

    const segments = key.split("/");
    if (
        segments.some(
            (segment) =>
                segment.length === 0 || segment === "." || segment === ".."
        )
    ) {
        return null;
    }

    const objectPath = resolve(root, ...segments);
    const rootPrefix = root.endsWith(sep) ? root : `${root}${sep}`;
    return objectPath.startsWith(rootPrefix) ? objectPath : null;
};

const contentTypeForKey = (key: string): string =>
    CONTENT_TYPES[extname(key).toLowerCase()] ?? "application/octet-stream";

const isNotFound = (error: unknown): boolean =>
    error instanceof Error &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === "ENOENT";

const signaturePayload = (
    key: string,
    contentType: string,
    expiresAt: number
): string => `${key}\n${contentType}\n${expiresAt}`;

const sign = (secret: string, payload: string): string =>
    createHmac("sha256", secret).update(payload).digest("base64url");

const signaturesMatch = (actual: string, expected: string): boolean => {
    const actualBytes = Buffer.from(actual);
    const expectedBytes = Buffer.from(expected);
    return (
        actualBytes.length === expectedBytes.length &&
        timingSafeEqual(actualBytes, expectedBytes)
    );
};

export const createLocalStorage = (
    options: LocalStorageOptions
): LocalStorage => {
    const root = resolve(options.directory);
    const uploadPath = normalizePath(
        options.uploadPath ?? "/api/raurus/uploads"
    );
    const signingSecret = options.signingSecret ?? crypto.randomUUID();
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;

    return {
        createUploadUrl: async (
            input: CreateUploadUrlInput
        ): Promise<UploadTarget> => {
            const expiresAt = Date.now() + input.expiresIn * 1000;
            const signature = sign(
                signingSecret,
                signaturePayload(input.key, input.contentType, expiresAt)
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
            const objectPath = resolveObjectPath(root, key);
            if (objectPath === null) {
                return null;
            }

            try {
                const info = await stat(objectPath);
                return info.isFile() ? { size: info.size } : null;
            } catch (error: unknown) {
                if (isNotFound(error)) {
                    return null;
                }

                throw error;
            }
        },

        getObject: async (key: string): Promise<StoredObject | null> => {
            const objectPath = resolveObjectPath(root, key);
            if (objectPath === null) {
                return null;
            }

            try {
                const bytes = await readFile(objectPath);
                return {
                    body: new Response(bytes).body,
                    contentType: contentTypeForKey(key),
                    contentLength: bytes.byteLength,
                    etag: null,
                };
            } catch (error: unknown) {
                if (isNotFound(error)) {
                    return null;
                }

                throw error;
            }
        },

        deleteObject: async (key: string): Promise<void> => {
            const objectPath = resolveObjectPath(root, key);
            if (objectPath === null) {
                return;
            }

            await rm(objectPath, { force: true });
        },

        handleUploadRequest: async (
            request: Request
        ): Promise<Response | null> => {
            const url = new URL(request.url);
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

            if (resolveObjectPath(root, key) === null) {
                return new Response("Invalid object key.", { status: 400 });
            }

            const expiresAt = Number(url.searchParams.get("expires"));
            if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
                return new Response("Upload URL expired.", { status: 403 });
            }

            const contentType = request.headers.get("content-type") ?? "";
            const signature = url.searchParams.get("signature");
            const expected = sign(
                signingSecret,
                signaturePayload(key, contentType, expiresAt)
            );
            if (signature === null || !signaturesMatch(signature, expected)) {
                return new Response("Invalid upload signature.", {
                    status: 403,
                });
            }

            const declaredSize = Number(request.headers.get("content-length"));
            if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
                return new Response(
                    "Uploaded file exceeds the upload size limit.",
                    { status: 413 }
                );
            }

            const bytes = new Uint8Array(await request.arrayBuffer());
            if (bytes.byteLength > maxBytes) {
                return new Response(
                    "Uploaded file exceeds the upload size limit.",
                    { status: 413 }
                );
            }

            const objectPath = resolveObjectPath(root, key);
            if (objectPath === null) {
                return new Response("Invalid object key.", { status: 400 });
            }

            await mkdir(dirname(objectPath), { recursive: true });
            await writeFile(objectPath, bytes);
            return new Response(null, { status: 204 });
        },
    };
};

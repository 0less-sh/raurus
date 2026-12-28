import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import {
    CONTENT_TYPES_BY_EXTENSION,
    DEFAULT_STORAGE_DIRECTORY,
    DEFAULT_UPLOAD_PATH,
    SECRET_FILE,
    UPLOAD_METHOD_ENUM,
} from "./constants";
import type {
    CreateUploadUrlInput,
    UploadHandlingStorage,
    UploadRequestOptions,
} from "./types";

export interface LocalStorageOptions {
    /** Directory where uploaded objects are stored. Default `.data/uploads` from the process cwd. */
    directory?: string;
    /**
     * Secret used to sign upload URLs. Defaults to a random secret persisted in
     * the storage directory for the local development server.
     */
    signingSecret?: string;
}

const normalizePath = (value: string) => {
    const trimmed = value.trim();

    if (trimmed.length === 0) {
        throw new TypeError("uploadPath must not be empty.");
    }

    const prefixed = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    const normalized = prefixed.replace(/\/+$/u, "");

    return `/${normalized.replace(/^\/+/u, "")}`;
};

const encodeKey = (key: string) =>
    key.split("/").map(encodeURIComponent).join("/");

const resolveObjectPath = (root: string, key: string) => {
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

    const objectPath = path.resolve(root, ...segments);
    const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;

    return objectPath.startsWith(rootPrefix) ? objectPath : null;
};

const contentTypeForKey = (key: string) =>
    CONTENT_TYPES_BY_EXTENSION[path.extname(key).toLowerCase()] ??
    "application/octet-stream";

const isNotFound = (error: unknown): error is NodeJS.ErrnoException =>
    error instanceof Error && "code" in error && error.code === "ENOENT";

const isAlreadyExists = (error: unknown): error is NodeJS.ErrnoException =>
    error instanceof Error && "code" in error && error.code === "EEXIST";

const signaturePayload = (
    key: string,
    contentType: string,
    expiresAt: number
) => `${key}\n${contentType}\n${expiresAt}`;

const sign = (secret: string, payload: string) =>
    createHmac("sha256", secret).update(payload).digest("base64url");

const signaturesMatch = (actual: string, expected: string) => {
    const actualBytes = Buffer.from(actual);
    const expectedBytes = Buffer.from(expected);

    return (
        actualBytes.length === expectedBytes.length &&
        timingSafeEqual(actualBytes, expectedBytes)
    );
};

const readOrCreateSecret = async (root: string) => {
    await mkdir(root, { recursive: true });
    const secretPath = path.resolve(root, SECRET_FILE);

    try {
        return await readFile(secretPath, "utf-8");
    } catch (error: unknown) {
        if (!isNotFound(error)) {
            throw error;
        }
    }

    const generated = crypto.randomUUID();

    try {
        await writeFile(secretPath, generated, { flag: "wx", mode: 0o600 });

        return generated;
    } catch (error: unknown) {
        if (!isAlreadyExists(error)) {
            throw error;
        }

        return await readFile(secretPath, "utf-8");
    }
};

export const createLocalStorage = (options: LocalStorageOptions = {}) => {
    const root = path.resolve(options.directory ?? DEFAULT_STORAGE_DIRECTORY);
    const configuredSecret = options.signingSecret;

    if (
        configuredSecret !== undefined &&
        configuredSecret.trim().length === 0
    ) {
        throw new TypeError("signingSecret must not be empty.");
    }

    let secretPromise: Promise<string> | undefined;

    const loadSecret = async () => {
        try {
            return await readOrCreateSecret(root);
        } catch (error: unknown) {
            secretPromise = undefined;
            throw error;
        }
    };

    const resolveSecret = async () => {
        if (configuredSecret !== undefined) {
            return configuredSecret;
        }

        secretPromise ??= loadSecret();

        return await secretPromise;
    };

    const storage: UploadHandlingStorage = {
        createUploadUrl: async (input: CreateUploadUrlInput) => {
            const expiresAt = Date.now() + input.expiresIn * 1000;
            const secret = await resolveSecret();

            const signature = sign(
                secret,
                signaturePayload(input.key, input.contentType, expiresAt)
            );

            const uploadPath = normalizePath(
                input.uploadPath ?? DEFAULT_UPLOAD_PATH
            );

            const url = `${uploadPath}/${encodeKey(input.key)}?expires=${expiresAt}&signature=${signature}`;

            return {
                method: UPLOAD_METHOD_ENUM.PUT,
                url,
                headers: { "Content-Type": input.contentType },
                expiresAt: new Date(expiresAt).toISOString(),
            };
        },

        headObject: async (key: string) => {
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

        getObject: async (key: string) => {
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

        deleteObject: async (key: string) => {
            const objectPath = resolveObjectPath(root, key);

            if (objectPath === null) {
                return;
            }

            await rm(objectPath, { force: true });
        },

        handleUploadRequest: async (
            request: Request,
            uploadOptions: UploadRequestOptions
        ) => {
            const url = new URL(request.url);
            const uploadPath = normalizePath(uploadOptions.uploadPath);
            const prefix = `${uploadPath}/`;

            if (!url.pathname.startsWith(prefix)) {
                return null;
            }

            if (request.method !== UPLOAD_METHOD_ENUM.PUT) {
                return new Response("Method not allowed.", {
                    status: 405,
                    headers: { allow: UPLOAD_METHOD_ENUM.PUT },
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
            const secret = await resolveSecret();
            const signature = url.searchParams.get("signature");

            const expected = sign(
                secret,
                signaturePayload(key, contentType, expiresAt)
            );

            if (signature === null || !signaturesMatch(signature, expected)) {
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

            const objectPath = resolveObjectPath(root, key);

            if (objectPath === null) {
                return new Response("Invalid object key.", { status: 400 });
            }

            await mkdir(path.dirname(objectPath), { recursive: true });
            await writeFile(objectPath, bytes);

            return new Response(null, { status: 204 });
        },
    };

    return storage;
};

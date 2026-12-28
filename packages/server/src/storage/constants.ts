import { DEFAULT_ADMIN_PATH } from "../auth/constants";

export const DEFAULT_UPLOAD_PATH = `${DEFAULT_ADMIN_PATH}/api/uploads`;
export const DEFAULT_STORAGE_DIRECTORY = ".data/uploads";
export const SECRET_FILE = ".signing-secret";

export const DEFAULT_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const DEFAULT_UPLOAD_EXPIRES_IN = 300;
export const MAX_UPLOAD_EXPIRES_IN = 604_800;

export const DEFAULT_ALLOWED_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/avif",
] as const;

export interface UploadExtensionsByContentType {
    readonly "image/png": "png";
    readonly "image/jpeg": "jpg";
    readonly "image/webp": "webp";
    readonly "image/gif": "gif";
    readonly "image/avif": "avif";
    readonly [contentType: string]: string | undefined;
}

export const UPLOAD_EXTENSIONS: UploadExtensionsByContentType = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
};

export interface ContentTypesByExtension {
    readonly ".avif": "image/avif";
    readonly ".gif": "image/gif";
    readonly ".jpeg": "image/jpeg";
    readonly ".jpg": "image/jpeg";
    readonly ".png": "image/png";
    readonly ".webp": "image/webp";
    readonly [extension: string]: string | undefined;
}

export const CONTENT_TYPES_BY_EXTENSION: ContentTypesByExtension = {
    ".avif": "image/avif",
    ".gif": "image/gif",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
};

export const UPLOAD_METHOD_ENUM = {
    PUT: "PUT",
} as const;

export type UploadMethod =
    (typeof UPLOAD_METHOD_ENUM)[keyof typeof UPLOAD_METHOD_ENUM];

export const UPLOAD_METHODS = [
    UPLOAD_METHOD_ENUM.PUT,
] as const satisfies readonly UploadMethod[];

export const DEFAULT_ADMIN_PATH = "/_raurus";
export const DEFAULT_API_PATH = `${DEFAULT_ADMIN_PATH}/api`;
export const DEFAULT_UPLOAD_PATH = `${DEFAULT_API_PATH}/uploads`;
export const DEFAULT_STORAGE_DIRECTORY = ".data/uploads";
export const DEFAULT_DATABASE_PATH = ".data/raurus.sqlite";
export const IN_MEMORY_DATABASE_PATH = ":memory:";
export const SECRET_FILE = ".signing-secret";

export const DEFAULT_MAX_BODY_BYTES = 1024 * 1024;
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

export const UPLOAD_EXTENSIONS: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
};

export const CONTENT_TYPES_BY_EXTENSION: Record<string, string> = {
    ".avif": "image/avif",
    ".gif": "image/gif",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
};

export const ROUTER_ERRORS = {
    BAD_REQUEST: { message: "Bad Request" },
    NOT_FOUND: { message: "Not Found" },
    CONFLICT: { message: "Conflict" },
    PAYLOAD_TOO_LARGE: { message: "Payload Too Large" },
    UNSUPPORTED_MEDIA_TYPE: { message: "Unsupported Media Type" },
    INTERNAL_SERVER_ERROR: { message: "Internal Server Error" },
} as const;

export const SETUP_CLAIM_ID = "raurus:setup-claim";
export const MAX_ADMIN_BODY_BYTES = 64 * 1024;
export const SETUP_CLAIM_TTL_MS = 10 * 60 * 1000;
export const RESET_PASSWORD_TOKEN_EXPIRES_IN_SECONDS = 60 * 60;
export const RECOVERY_ATTEMPT_LIMIT = 5;
export const RECOVERY_ATTEMPT_WINDOW_MS = 60 * 1000;
export const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7;
export const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export const CONTENT_SECURITY_POLICY =
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data: http: https:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

export const PLACEHOLDER_COLLECTION = "raurus_placeholders";
export const ASSET_COLLECTION = "raurus_assets";
export const PUBLISHED_COLLECTION = "raurus_published_pages";
export const META_COLLECTION = "raurus_meta";

export const PLACEHOLDER_COLUMNS = [
    "page_id",
    "placeholder_id",
    "data",
    "updated_at",
] as const;

export const ASSET_COLUMNS = [
    "id",
    "object_key",
    "status",
    "content_type",
    "size",
    "filename",
    "page_id",
    "placeholder_id",
    "url",
    "created_at",
    "updated_at",
] as const;

export const ASSET_UPDATE_COLUMNS = ASSET_COLUMNS.filter(
    (column) => column !== "id"
);

export const URL_SCHEME_PATTERN = /^(?<scheme>[a-zA-Z][a-zA-Z0-9+.-]*):/u;
export const ALLOWED_LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

export const RAURUS_OPERATIONS = [
    "page:read",
    "page:draft:read",
    "page:publish",
    "placeholder:write",
    "placeholder:delete",
    "asset:create",
    "asset:complete",
    "asset:read",
    "asset:delete",
    "docs:read",
] as const;
export type RaurusOperation = (typeof RAURUS_OPERATIONS)[number];

export const AUTHORIZE_STATUSES = [401, 403] as const;
export type AuthorizeStatus = (typeof AUTHORIZE_STATUSES)[number];

export const ASSET_STATUSES = ["pending", "ready"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const SQL_DIALECTS = ["sqlite", "postgres", "mysql"] as const;
export type SqlDialect = (typeof SQL_DIALECTS)[number];

export const PLACEHOLDER_TYPE_TEXT = "text";
export const PLACEHOLDER_TYPE_IMAGE = "image";
export const PLACEHOLDER_TYPE_LINK = "link";
export const PLACEHOLDER_TYPES = [
    PLACEHOLDER_TYPE_TEXT,
    PLACEHOLDER_TYPE_IMAGE,
    PLACEHOLDER_TYPE_LINK,
] as const;
export type PlaceholderType = (typeof PLACEHOLDER_TYPES)[number];

export const UPLOAD_METHOD = "PUT" as const;
export type UploadMethod = typeof UPLOAD_METHOD;

export const ADMIN_BUTTON_VARIANTS = ["primary", "secondary"] as const;
export type AdminButtonVariant = (typeof ADMIN_BUTTON_VARIANTS)[number];

export const REDIRECT_STATUSES = [302, 303] as const;
export type RedirectStatus = (typeof REDIRECT_STATUSES)[number];

export const HISTORY_MODES = ["push", "replace"] as const;
export type HistoryMode = (typeof HISTORY_MODES)[number];

export const DASHBOARD_QUERY_KEY_PREFIX = "raurus-dashboard";

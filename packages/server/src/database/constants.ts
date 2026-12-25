export const DEFAULT_DATABASE_PATH = ".data/raurus.sqlite";
export const IN_MEMORY_DATABASE_PATH = ":memory:";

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

export const ASSET_STATUS_ENUM = {
    PENDING: "pending",
    READY: "ready",
} as const;

export type AssetStatus =
    (typeof ASSET_STATUS_ENUM)[keyof typeof ASSET_STATUS_ENUM];

export const ASSET_STATUSES = [
    ASSET_STATUS_ENUM.PENDING,
    ASSET_STATUS_ENUM.READY,
] as const satisfies readonly AssetStatus[];

export const SQL_DIALECT_ENUM = {
    SQLITE: "sqlite",
    POSTGRES: "postgres",
    MYSQL: "mysql",
} as const;

export type SqlDialect =
    (typeof SQL_DIALECT_ENUM)[keyof typeof SQL_DIALECT_ENUM];

export const SQL_DIALECTS = [
    SQL_DIALECT_ENUM.SQLITE,
    SQL_DIALECT_ENUM.POSTGRES,
    SQL_DIALECT_ENUM.MYSQL,
] as const satisfies readonly SqlDialect[];

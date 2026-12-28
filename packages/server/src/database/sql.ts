import type { Data } from "../placeholders";
import { cloneData, parseData, placeholdersEqual } from "../placeholders";
import {
    ASSET_COLUMNS,
    ASSET_UPDATE_COLUMNS,
    ASSET_STATUS_ENUM,
    PLACEHOLDER_COLUMNS,
    SQL_DIALECT_ENUM,
} from "./constants";
import type { SqlDialect } from "./constants";
import type {
    AssetRecord,
    ContentRepository,
    PageSummary,
    PublishPageResult,
    PublishedPageSnapshot,
} from "./types";

export { SQL_DIALECTS } from "./constants";

export type { SqlDialect } from "./constants";

export type SqlValue = string | number | null;

export interface SqlDriver {
    dialect: SqlDialect;
    all: (
        sql: string,
        params: readonly SqlValue[]
    ) => Promise<readonly Record<string, unknown>[]>;
    run: (sql: string, params: readonly SqlValue[]) => Promise<void>;
}

const schemaStatements = (dialect: SqlDialect): string[] => {
    const idType = dialect === SQL_DIALECT_ENUM.MYSQL ? "VARCHAR(255)" : "TEXT";
    const textType = dialect === SQL_DIALECT_ENUM.MYSQL ? "LONGTEXT" : "TEXT";

    return [
        `CREATE TABLE IF NOT EXISTS raurus_placeholders (
            page_id ${idType} NOT NULL,
            placeholder_id ${idType} NOT NULL,
            data ${textType} NOT NULL,
            updated_at ${idType} NOT NULL,
            PRIMARY KEY (page_id, placeholder_id)
        )`,
        `CREATE TABLE IF NOT EXISTS raurus_assets (
            id ${idType} PRIMARY KEY,
            object_key ${idType} NOT NULL,
            status ${idType} NOT NULL,
            content_type ${idType} NOT NULL,
            size INTEGER,
            filename ${textType},
            page_id ${idType},
            placeholder_id ${idType},
            url ${textType},
            created_at ${idType} NOT NULL,
            updated_at ${idType} NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS raurus_published_pages (
            page_id ${idType} PRIMARY KEY,
            snapshot ${textType} NOT NULL,
            revision INTEGER NOT NULL,
            published_at ${idType} NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS raurus_meta (
            meta_key ${idType} PRIMARY KEY,
            value ${textType} NOT NULL
        )`,
    ];
};

const readString = (row: Record<string, unknown>, column: string): string => {
    const value = row[column];

    if (typeof value !== "string") {
        throw new TypeError(`Stored ${column} is not a string.`);
    }

    return value;
};

const readNullableString = (
    row: Record<string, unknown>,
    column: string
): string | null => {
    const value = row[column];

    if (value === null || value === undefined) {
        return null;
    }

    if (typeof value !== "string") {
        throw new TypeError(`Stored ${column} is not a string.`);
    }

    return value;
};

const readCount = (row: Record<string, unknown>, column: string): number => {
    const value = row[column];

    if (typeof value === "number") {
        return value;
    }

    if (typeof value === "bigint") {
        return Number(value);
    }

    if (typeof value === "string" && /^\d+$/u.test(value)) {
        return Number(value);
    }

    throw new TypeError(`Stored ${column} is not a count.`);
};

const readNullableNumber = (
    row: Record<string, unknown>,
    column: string
): number | null => {
    const value = row[column];

    if (value === null || value === undefined) {
        return null;
    }

    if (typeof value !== "number") {
        throw new TypeError(`Stored ${column} is not a number.`);
    }

    return value;
};

const parseAssetRow = (row: Record<string, unknown>): AssetRecord => ({
    id: readString(row, "id"),
    objectKey: readString(row, "object_key"),
    status:
        readString(row, "status") === ASSET_STATUS_ENUM.READY
            ? ASSET_STATUS_ENUM.READY
            : ASSET_STATUS_ENUM.PENDING,
    contentType: readString(row, "content_type"),
    size: readNullableNumber(row, "size"),
    filename: readNullableString(row, "filename"),
    pageId: readNullableString(row, "page_id"),
    placeholderId: readNullableString(row, "placeholder_id"),
    url: readNullableString(row, "url"),
    createdAt: readString(row, "created_at"),
    updatedAt: readString(row, "updated_at"),
});

const parsePlaceholderRow = (row: Record<string, unknown>): Data => {
    const parsed: unknown = JSON.parse(readString(row, "data"));
    const data = parseData(parsed);

    if (data === null) {
        throw new Error("Stored placeholder data is invalid.");
    }

    return cloneData(data);
};

const parsePublishedRow = (
    row: Record<string, unknown>
): PublishedPageSnapshot => {
    const parsed: unknown = JSON.parse(readString(row, "snapshot"));

    if (!Array.isArray(parsed)) {
        throw new TypeError("Stored published snapshot is invalid.");
    }

    const placeholders: Data[] = [];

    for (const item of parsed) {
        const data = parseData(item);

        if (data === null) {
            throw new Error("Stored published snapshot is invalid.");
        }

        placeholders.push(cloneData(data));
    }

    return {
        pageId: readString(row, "page_id"),
        placeholders,
        revision: readCount(row, "revision"),
        publishedAt: readString(row, "published_at"),
    };
};

export const createSqlRepository = (driver: SqlDriver): ContentRepository => {
    const { dialect } = driver;

    const param = (index: number): string =>
        dialect === SQL_DIALECT_ENUM.POSTGRES ? `$${index}` : "?";

    const bindings = (count: number, offset = 0): string =>
        Array.from({ length: count }, (_, index) =>
            param(offset + index + 1)
        ).join(", ");

    const upsertClause = (
        conflictColumns: string[],
        updateColumns: string[]
    ): string => {
        if (dialect === SQL_DIALECT_ENUM.MYSQL) {
            const assignments = updateColumns
                .map((column) => `${column} = VALUES(${column})`)
                .join(", ");

            return ` ON DUPLICATE KEY UPDATE ${assignments}`;
        }

        const assignments = updateColumns
            .map((column) => `${column} = excluded.${column}`)
            .join(", ");

        return ` ON CONFLICT (${conflictColumns.join(", ")}) DO UPDATE SET ${assignments}`;
    };

    let schemaReady: Promise<void> | undefined;

    const listPlaceholderRows = async (
        pageId: string
    ): Promise<readonly Record<string, unknown>[]> =>
        await driver.all(
            `SELECT data FROM raurus_placeholders WHERE page_id = ${param(1)}`,
            [pageId]
        );

    const bootstrapPublished = async (): Promise<void> => {
        const marker = await driver.all(
            `SELECT value FROM raurus_meta WHERE meta_key = ${param(1)}`,
            ["published_bootstrap_v1"]
        );

        if (marker.length > 0) {
            return;
        }

        const publishedRows = await driver.all(
            "SELECT page_id FROM raurus_published_pages",
            []
        );

        const publishedIds = new Set(
            publishedRows.map((row) => readString(row, "page_id"))
        );

        const pages = await driver.all(
            "SELECT DISTINCT page_id FROM raurus_placeholders ORDER BY page_id",
            []
        );

        const now = new Date().toISOString();

        for (const row of pages) {
            const pageId = readString(row, "page_id");

            if (publishedIds.has(pageId)) {
                continue;
            }

            // oxlint-disable-next-line eslint/no-await-in-loop -- sequential bootstrap writes
            const placeholders = await listPlaceholderRows(pageId);

            const snapshot = JSON.stringify(
                placeholders.map(parsePlaceholderRow)
            );

            // oxlint-disable-next-line eslint/no-await-in-loop -- sequential bootstrap writes
            await driver.run(
                `INSERT INTO raurus_published_pages (page_id, snapshot, revision, published_at) VALUES (${bindings(4)})${upsertClause(
                    ["page_id"],
                    ["snapshot", "revision", "published_at"]
                )}`,
                [pageId, snapshot, 1, now]
            );
        }

        await driver.run(
            `INSERT INTO raurus_meta (meta_key, value) VALUES (${bindings(2)})${upsertClause(
                ["meta_key"],
                ["value"]
            )}`,
            ["published_bootstrap_v1", "1"]
        );
    };

    const initializeSchema = async (): Promise<void> => {
        try {
            await Promise.all(
                schemaStatements(dialect).map(async (statement) => {
                    await driver.run(statement, []);
                })
            );
            await bootstrapPublished();
        } catch (error: unknown) {
            schemaReady = undefined;
            throw error;
        }
    };

    const ensureSchema = async (): Promise<void> => {
        schemaReady ??= initializeSchema();
        await schemaReady;
    };

    return {
        listPages: async (): Promise<PageSummary[]> => {
            await ensureSchema();

            const rows = await driver.all(
                "SELECT page_id, COUNT(*) AS placeholder_count FROM raurus_placeholders GROUP BY page_id",
                []
            );

            const publishedRows = await driver.all(
                "SELECT page_id FROM raurus_published_pages",
                []
            );

            const counts = new Map<string, number>();

            for (const row of rows) {
                counts.set(
                    readString(row, "page_id"),
                    readCount(row, "placeholder_count")
                );
            }

            for (const row of publishedRows) {
                const pageId = readString(row, "page_id");

                if (!counts.has(pageId)) {
                    counts.set(pageId, 0);
                }
            }

            return [...counts.entries()]
                .map(([pageId, placeholderCount]) => ({
                    pageId,
                    placeholderCount,
                }))
                .toSorted((left, right) =>
                    left.pageId.localeCompare(right.pageId)
                );
        },

        listPlaceholders: async (pageId) => {
            await ensureSchema();
            const rows = await listPlaceholderRows(pageId);

            return rows.map(parsePlaceholderRow);
        },

        savePlaceholder: async (pageId, data) => {
            await ensureSchema();
            const now = new Date().toISOString();

            const values: SqlValue[] = [
                pageId,
                data.placeholder_id,
                JSON.stringify(data),
                now,
            ];

            await driver.run(
                `INSERT INTO raurus_placeholders (${PLACEHOLDER_COLUMNS.join(", ")}) VALUES (${bindings(PLACEHOLDER_COLUMNS.length)})${upsertClause(
                    ["page_id", "placeholder_id"],
                    ["data", "updated_at"]
                )}`,
                values
            );
        },

        deletePlaceholder: async (pageId, placeholderId) => {
            await ensureSchema();
            await driver.run(
                `DELETE FROM raurus_placeholders WHERE page_id = ${param(1)} AND placeholder_id = ${param(2)}`,
                [pageId, placeholderId]
            );
        },

        getPublishedPage: async (pageId) => {
            await ensureSchema();

            const rows = await driver.all(
                `SELECT page_id, snapshot, revision, published_at FROM raurus_published_pages WHERE page_id = ${param(
                    1
                )}`,
                [pageId]
            );

            const [row] = rows;

            return row === undefined ? null : parsePublishedRow(row);
        },

        publishPage: async (pageId): Promise<PublishPageResult> => {
            await ensureSchema();
            const rows = await listPlaceholderRows(pageId);
            const draft = rows.map(parsePlaceholderRow);

            const existing = await driver.all(
                `SELECT page_id, snapshot, revision, published_at FROM raurus_published_pages WHERE page_id = ${param(
                    1
                )}`,
                [pageId]
            );

            const [existingRow] = existing;

            const published =
                existingRow === undefined
                    ? null
                    : parsePublishedRow(existingRow);

            if (
                published !== null &&
                placeholdersEqual(published.placeholders, draft)
            ) {
                return {
                    pageId: published.pageId,
                    placeholders: published.placeholders.map((item) =>
                        cloneData(item)
                    ),
                    revision: published.revision,
                    publishedAt: published.publishedAt,
                    published: false,
                };
            }

            if (published === null && draft.length === 0) {
                return {
                    pageId,
                    placeholders: [],
                    revision: 0,
                    publishedAt: null,
                    published: false,
                };
            }

            const revision = (published?.revision ?? 0) + 1;
            const publishedAt = new Date().toISOString();
            const snapshot = JSON.stringify(draft);
            await driver.run(
                `INSERT INTO raurus_published_pages (page_id, snapshot, revision, published_at) VALUES (${bindings(4)})${upsertClause(
                    ["page_id"],
                    ["snapshot", "revision", "published_at"]
                )}`,
                [pageId, snapshot, revision, publishedAt]
            );

            return {
                pageId,
                placeholders: draft.map((item) => cloneData(item)),
                revision,
                publishedAt,
                published: true,
            };
        },

        getAsset: async (id) => {
            await ensureSchema();

            const rows = await driver.all(
                `SELECT ${ASSET_COLUMNS.join(", ")} FROM raurus_assets WHERE id = ${param(1)}`,
                [id]
            );

            const [row] = rows;

            return row === undefined ? null : parseAssetRow(row);
        },

        saveAsset: async (asset) => {
            await ensureSchema();

            const values: SqlValue[] = [
                asset.id,
                asset.objectKey,
                asset.status,
                asset.contentType,
                asset.size,
                asset.filename,
                asset.pageId,
                asset.placeholderId,
                asset.url,
                asset.createdAt,
                asset.updatedAt,
            ];

            await driver.run(
                `INSERT INTO raurus_assets (${ASSET_COLUMNS.join(", ")}) VALUES (${bindings(ASSET_COLUMNS.length)})${upsertClause(
                    ["id"],
                    ASSET_UPDATE_COLUMNS
                )}`,
                values
            );
        },

        deleteAsset: async (id) => {
            await ensureSchema();
            await driver.run(
                `DELETE FROM raurus_assets WHERE id = ${param(1)}`,
                [id]
            );
        },
    };
};

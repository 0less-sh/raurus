import type { Data } from "../placeholders";
import { cloneData, parseData } from "../placeholders";
import type { AssetRecord, ContentRepository, PageSummary } from "./types";

export type SqlDialect = "sqlite" | "postgres" | "mysql";

export type SqlValue = string | number | null;

export interface SqlDriver {
    dialect: SqlDialect;
    all: (
        sql: string,
        params: readonly SqlValue[]
    ) => Promise<readonly Record<string, unknown>[]>;
    run: (sql: string, params: readonly SqlValue[]) => Promise<void>;
}

const placeholderColumns = ["page_id", "placeholder_id", "data", "updated_at"];

const assetColumns = [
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
];

const assetUpdateColumns = assetColumns.filter((column) => column !== "id");

const schemaStatements = (dialect: SqlDialect): string[] => {
    const idType = dialect === "mysql" ? "VARCHAR(255)" : "TEXT";
    const textType = dialect === "mysql" ? "LONGTEXT" : "TEXT";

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
    status: readString(row, "status") === "ready" ? "ready" : "pending",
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

export const createSqlRepository = (driver: SqlDriver): ContentRepository => {
    const { dialect } = driver;
    const param = (index: number): string =>
        dialect === "postgres" ? `$${index}` : "?";
    const bindings = (count: number, offset = 0): string =>
        Array.from({ length: count }, (_, index) =>
            param(offset + index + 1)
        ).join(", ");
    const upsertClause = (
        conflictColumns: string[],
        updateColumns: string[]
    ): string => {
        if (dialect === "mysql") {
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
    const initializeSchema = async (): Promise<void> => {
        try {
            await Promise.all(
                schemaStatements(dialect).map(async (statement) => {
                    await driver.run(statement, []);
                })
            );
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
                "SELECT page_id, COUNT(*) AS placeholder_count FROM raurus_placeholders GROUP BY page_id ORDER BY page_id",
                []
            );
            return rows.map((row) => ({
                pageId: readString(row, "page_id"),
                placeholderCount: readCount(row, "placeholder_count"),
            }));
        },

        listPlaceholders: async (pageId) => {
            await ensureSchema();
            const rows = await driver.all(
                `SELECT data FROM raurus_placeholders WHERE page_id = ${param(1)}`,
                [pageId]
            );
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
                `INSERT INTO raurus_placeholders (${placeholderColumns.join(", ")}) VALUES (${bindings(placeholderColumns.length)})${upsertClause(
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

        getAsset: async (id) => {
            await ensureSchema();
            const rows = await driver.all(
                `SELECT ${assetColumns.join(", ")} FROM raurus_assets WHERE id = ${param(1)}`,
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
                `INSERT INTO raurus_assets (${assetColumns.join(", ")}) VALUES (${bindings(assetColumns.length)})${upsertClause(
                    ["id"],
                    assetUpdateColumns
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

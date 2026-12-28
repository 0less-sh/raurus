import { SQL_DIALECT_ENUM } from "./constants";
import type { SqlDriver, SqlValue } from "./sql";
import { createSqlRepository } from "./sql";
import type { ContentRepository } from "./types";

export interface PgQueryResultLike {
    rows: readonly Record<string, unknown>[];
}

export interface PgPoolLike {
    query: (sql: string, params?: SqlValue[]) => Promise<PgQueryResultLike>;
}

export const postgresRepository = (pool: PgPoolLike): ContentRepository => {
    const driver: SqlDriver = {
        dialect: SQL_DIALECT_ENUM.POSTGRES,
        all: async (sql, params) => {
            const result = await pool.query(sql, [...params]);

            return result.rows;
        },
        run: async (sql, params) => {
            await pool.query(sql, [...params]);
        },
    };

    return createSqlRepository(driver);
};

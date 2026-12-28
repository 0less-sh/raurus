import { SQL_DIALECT_ENUM } from "./constants";
import type { SqlDriver, SqlRow, SqlValue } from "./sql";
import { createSqlRepository } from "./sql";

export interface PgQueryResultLike {
    rows: readonly SqlRow[];
}

export interface PgPoolLike {
    query: (sql: string, params?: SqlValue[]) => Promise<PgQueryResultLike>;
}

export const postgresRepository = (pool: PgPoolLike) => {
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

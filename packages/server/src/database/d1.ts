import { SQL_DIALECT_ENUM } from "./constants";
import type { SqlDriver, SqlValue } from "./sql";
import { createSqlRepository } from "./sql";
import type { ContentRepository } from "./types";

export interface D1PreparedStatementLike {
    bind: (...values: SqlValue[]) => D1PreparedStatementLike;
    all: () => Promise<{ results?: Record<string, unknown>[] }>;
    run: () => Promise<unknown>;
}

export interface D1DatabaseLike {
    prepare: (query: string) => D1PreparedStatementLike;
}

export const d1Repository = (db: D1DatabaseLike): ContentRepository => {
    const driver: SqlDriver = {
        dialect: SQL_DIALECT_ENUM.SQLITE,
        all: async (sql, params) => {
            const statement = db.prepare(sql);

            const bound =
                params.length === 0 ? statement : statement.bind(...params);

            const result = await bound.all();

            return result.results ?? [];
        },
        run: async (sql, params) => {
            const statement = db.prepare(sql);

            const bound =
                params.length === 0 ? statement : statement.bind(...params);

            await bound.run();
        },
    };

    return createSqlRepository(driver);
};

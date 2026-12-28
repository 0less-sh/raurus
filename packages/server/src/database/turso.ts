import { SQL_DIALECT_ENUM } from "./constants";
import type { SqlDriver, SqlValue } from "./sql";
import { createSqlRepository } from "./sql";
import type { ContentRepository } from "./types";

export interface TursoResultSetLike {
    rows: readonly Record<string, unknown>[];
}

export interface TursoClientLike {
    execute: (statement: {
        sql: string;
        args: SqlValue[];
    }) => Promise<TursoResultSetLike>;
}

export const tursoRepository = (client: TursoClientLike): ContentRepository => {
    const runStatement = async (
        sql: string,
        params: readonly SqlValue[]
    ): Promise<readonly Record<string, unknown>[]> => {
        const result = await client.execute({ sql, args: [...params] });

        return result.rows;
    };

    const driver: SqlDriver = {
        dialect: SQL_DIALECT_ENUM.SQLITE,
        all: runStatement,
        run: async (sql, params) => {
            await runStatement(sql, params);
        },
    };

    return createSqlRepository(driver);
};

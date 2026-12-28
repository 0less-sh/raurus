import { SQL_DIALECT_ENUM } from "./constants";
import type { SqlDriver, SqlRow, SqlValue } from "./sql";
import { createSqlRepository } from "./sql";

export interface TursoResultSetLike {
    rows: readonly SqlRow[];
}

export interface TursoClientLike {
    execute: (statement: {
        sql: string;
        args: SqlValue[];
    }) => Promise<TursoResultSetLike>;
}

export const tursoRepository = (client: TursoClientLike) => {
    const runStatement = async (sql: string, params: readonly SqlValue[]) => {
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

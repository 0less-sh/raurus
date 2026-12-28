import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import {
    DEFAULT_DATABASE_PATH,
    IN_MEMORY_DATABASE_PATH,
    SQL_DIALECT_ENUM,
} from "./constants";
import { createSqlRepository } from "./sql";
import type { SqlDriver } from "./sql";
import type { ContentRepository } from "./types";

export interface LocalRepositoryOptions {
    /** SQLite database file. Default `.data/raurus.sqlite` from the process cwd; `":memory:"` for ephemeral storage. */
    path?: string;
}

export interface LocalRepository extends ContentRepository {
    /** Underlying SQLite database, e.g. to share with Better Auth via `authDatabase`. */
    database: DatabaseSync;
    close: () => void;
}

/**
 * Node.js local SQLite repository backed by `node:sqlite`. Requires Node >= 22.5.
 * Uses WAL journaling for file-backed databases so dev-server reloads can read and write.
 */
export const createLocalRepository = (options: LocalRepositoryOptions = {}) => {
    const configuredPath = options.path ?? DEFAULT_DATABASE_PATH;

    const databasePath =
        configuredPath === IN_MEMORY_DATABASE_PATH
            ? configuredPath
            : path.resolve(configuredPath);

    if (databasePath !== IN_MEMORY_DATABASE_PATH) {
        mkdirSync(path.dirname(databasePath), { recursive: true });
    }

    const database = new DatabaseSync(databasePath);

    if (databasePath !== IN_MEMORY_DATABASE_PATH) {
        database.exec("PRAGMA journal_mode = WAL");
    }

    const driver: SqlDriver = {
        dialect: SQL_DIALECT_ENUM.SQLITE,
        all: async (sql, params) => {
            await Promise.resolve();
            const statement = database.prepare(sql);

            return statement.all(...params);
        },
        run: async (sql, params) => {
            await Promise.resolve();
            const statement = database.prepare(sql);
            statement.run(...params);
        },
    };

    const sqlRepository = createSqlRepository(driver);

    const repository: LocalRepository = {
        ...sqlRepository,
        database,
        close: () => {
            if (database.isOpen) {
                database.close();
            }
        },
    };

    return repository;
};

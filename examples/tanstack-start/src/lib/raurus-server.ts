import { resolve } from "node:path";

import { createRaurusServer } from "@raurus/server";
import type { RaurusServer } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";

const DEFAULT_STORAGE_DIRECTORY = ".data/uploads";
const DEFAULT_DATABASE_PATH = ".data/raurus.sqlite";

export interface TanStackStartRaurusBackend {
    server: RaurusServer;
    fetch: (request: Request) => Promise<Response>;
}

export const createTanStackStartRaurusBackend =
    (): TanStackStartRaurusBackend => {
        const server = createRaurusServer({
            storage: createLocalStorage({
                directory: resolve(
                    process.env["RAURUS_STORAGE_DIR"] ??
                        DEFAULT_STORAGE_DIRECTORY
                ),
            }),
            database: createLocalRepository({
                path:
                    process.env["RAURUS_DATABASE_PATH"] ??
                    DEFAULT_DATABASE_PATH,
            }),
        });

        return {
            server,
            fetch: server.fetch,
        };
    };

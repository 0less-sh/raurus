import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { createRaurusAuth } from "@raurus/auth";
import type { RaurusAuth } from "@raurus/auth";
import { createRaurusServer } from "@raurus/server";
import type { ContentRepository, RaurusServer } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";

const DEFAULT_STORAGE_DIRECTORY = ".data/uploads";
const DEFAULT_DATABASE_PATH = ".data/raurus.sqlite";
const DEFAULT_AUTH_DATABASE_PATH = ".data/raurus-auth.sqlite";
const DEFAULT_APP_URL = "http://localhost:3001";
const DEFAULT_AUTH_SECRET =
    "raurus-vinext-example-development-secret-change-me-000000";
const ADMIN_PATH = "/_raurus";
const PAGE_ID = "home";

export interface VinextRaurusBackend {
    server: RaurusServer;
    fetch: (request: Request) => Promise<Response>;
    admin: RaurusAuth;
    adminFetch: (request: Request) => Promise<Response>;
    repository: ContentRepository;
    pageId: string;
}

const openAuthDatabase = (): DatabaseSync => {
    const configured =
        process.env["RAURUS_AUTH_DATABASE_PATH"] ?? DEFAULT_AUTH_DATABASE_PATH;
    if (configured === ":memory:") {
        return new DatabaseSync(configured);
    }
    const databasePath = path.resolve(configured);
    mkdirSync(path.dirname(databasePath), { recursive: true });
    return new DatabaseSync(databasePath);
};

export const createVinextRaurusBackend = (): VinextRaurusBackend => {
    const repository = createLocalRepository({
        path: process.env["RAURUS_DATABASE_PATH"] ?? DEFAULT_DATABASE_PATH,
    });
    const baseURL = process.env["BETTER_AUTH_URL"] ?? DEFAULT_APP_URL;
    const setupToken = process.env["RAURUS_SETUP_TOKEN"];
    const admin = createRaurusAuth({
        database: openAuthDatabase(),
        content: repository,
        path: ADMIN_PATH,
        baseURL,
        secret: process.env["BETTER_AUTH_SECRET"] ?? DEFAULT_AUTH_SECRET,
        trustedOrigins: [baseURL],
        ...(setupToken === undefined ? {} : { setupToken }),
    });
    const server = createRaurusServer({
        storage: createLocalStorage({
            directory: path.resolve(
                process.env["RAURUS_STORAGE_DIR"] ?? DEFAULT_STORAGE_DIRECTORY
            ),
        }),
        database: repository,
        authorize: admin.authorize,
        trustedOrigins: [baseURL],
    });

    return {
        server,
        fetch: server.fetch,
        admin,
        adminFetch: admin.fetch,
        repository,
        pageId: PAGE_ID,
    };
};

let backend: VinextRaurusBackend | undefined;

export const getVinextRaurusBackend = (): VinextRaurusBackend => {
    backend ??= createVinextRaurusBackend();
    return backend;
};

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { createRaurusAuth } from "@raurus/auth";
import type { RaurusAuth, RaurusPasswordResetEmail } from "@raurus/auth";
import { createRaurusServer } from "@raurus/server";
import type { ContentRepository, RaurusServer } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";

import { env } from "./env";

const ADMIN_PATH = "/_raurus";
const PAGE_ID = "home";

export interface TanStackStartRaurusBackend {
    server: RaurusServer;
    fetch: (request: Request) => Promise<Response>;
    admin: RaurusAuth;
    adminFetch: (request: Request) => Promise<Response>;
    repository: ContentRepository;
    pageId: string;
}

const openAuthDatabase = (): DatabaseSync => {
    const configured = env.RAURUS_AUTH_DATABASE_PATH;
    if (configured === ":memory:") {
        return new DatabaseSync(configured);
    }
    const databasePath = resolve(configured);
    mkdirSync(dirname(databasePath), { recursive: true });
    return new DatabaseSync(databasePath);
};

export const createTanStackStartRaurusBackend =
    (): TanStackStartRaurusBackend => {
        const repository = createLocalRepository({
            path: env.RAURUS_DATABASE_PATH,
        });
        const baseURL = env.BETTER_AUTH_URL;
        const setupToken = env.RAURUS_SETUP_TOKEN;
        const signingSecret = env.RAURUS_SIGNING_SECRET;
        const sendResetPassword =
            env.NODE_ENV === "production"
                ? undefined
                : (message: RaurusPasswordResetEmail) => {
                      console.info(
                          `[raurus] Password reset for ${message.to}: ${message.url}`
                      );
                  };
        const admin = createRaurusAuth({
            database: openAuthDatabase(),
            content: repository,
            path: ADMIN_PATH,
            baseURL,
            secret: env.BETTER_AUTH_SECRET,
            trustedOrigins: [baseURL],
            ...(setupToken === undefined ? {} : { setupToken }),
            ...(sendResetPassword === undefined ? {} : { sendResetPassword }),
        });
        const server = createRaurusServer({
            storage: createLocalStorage({
                directory: resolve(env.RAURUS_STORAGE_DIR),
                ...(signingSecret === undefined ? {} : { signingSecret }),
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

let backend: TanStackStartRaurusBackend | undefined;

export const getTanStackStartRaurusBackend = (): TanStackStartRaurusBackend => {
    backend ??= createTanStackStartRaurusBackend();
    return backend;
};

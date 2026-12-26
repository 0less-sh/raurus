import { createRaurus } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";
import { createEnv } from "@t3-oss/env-core";
import { type } from "arktype";

const DEFAULT_APP_URL = "http://localhost:3003";
const DEFAULT_AUTH_SECRET =
    "raurus-plain-html-example-development-secret-change-me-000000";

const appenv = createEnv({
    server: {
        RAURUS_STORAGE_DIR: type("string > 0 | undefined").pipe(
            (value) => value ?? ".data/uploads"
        ),
        RAURUS_DATABASE_PATH: type("string > 0 | undefined").pipe(
            (value) => value ?? ".data/raurus.sqlite"
        ),
        RAURUS_SIGNING_SECRET: type("string > 0 | undefined"),
        BETTER_AUTH_URL: type("string.url | undefined").pipe(
            (value) => value ?? DEFAULT_APP_URL
        ),
        BETTER_AUTH_SECRET: type("string >= 32 | undefined").pipe(
            (value) => value ?? DEFAULT_AUTH_SECRET
        ),
        RAURUS_SETUP_TOKEN: type("string > 0 | undefined"),
        NODE_ENV: type("string | undefined"),
    },
    runtimeEnv: { ...process.env },
    emptyStringAsUndefined: true,
});

const production =
    process.argv.includes("--production") || appenv.NODE_ENV === "production";

const repository = createLocalRepository({ path: appenv.RAURUS_DATABASE_PATH });

const sendResetPassword = (message) => {
    console.info(`[raurus] Password reset for ${message.to}: ${message.url}`);
};

export const raurus = createRaurus({
    content: repository,
    authDatabase: repository.database,
    storage: createLocalStorage({
        directory: appenv.RAURUS_STORAGE_DIR,
        signingSecret: appenv.RAURUS_SIGNING_SECRET,
    }),
    baseURL: appenv.BETTER_AUTH_URL,
    secret: appenv.BETTER_AUTH_SECRET,
    setupToken: appenv.RAURUS_SETUP_TOKEN,
    ...(production ? {} : { sendResetPassword }),
});

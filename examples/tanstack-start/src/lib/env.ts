import { createEnv } from "@t3-oss/env-core";
import { type } from "arktype";

const DEFAULT_APP_URL = "http://localhost:3000";
const DEFAULT_AUTH_SECRET =
    "raurus-tanstack-example-development-secret-change-me-000000";

export const env = createEnv({
    server: {
        RAURUS_STORAGE_DIR: type("string > 0 | undefined").pipe(
            (value) => value ?? ".data/uploads"
        ),
        RAURUS_DATABASE_PATH: type("string > 0 | undefined").pipe(
            (value) => value ?? ".data/raurus.sqlite"
        ),
        RAURUS_AUTH_DATABASE_PATH: type("string > 0 | undefined").pipe(
            (value) => value ?? ".data/raurus-auth.sqlite"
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
    runtimeEnv: { ...import.meta.env, ...process.env },
    emptyStringAsUndefined: true,
});

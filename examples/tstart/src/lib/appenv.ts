import { createEnv } from "@t3-oss/env-core";
import * as v from "valibot";

const DEFAULT_APP_URL = "http://localhost:3000";
const DEFAULT_AUTH_SECRET =
    "raurus-tanstack-example-development-secret-change-me-000000";

export const appenv = createEnv({
    server: {
        RAURUS_STORAGE_DIR: v.pipe(
            v.optional(v.pipe(v.string(), v.minLength(1))),
            v.transform((value) => value ?? ".data/uploads")
        ),
        RAURUS_DATABASE_PATH: v.pipe(
            v.optional(v.pipe(v.string(), v.minLength(1))),
            v.transform((value) => value ?? ".data/raurus.sqlite")
        ),
        RAURUS_SIGNING_SECRET: v.optional(v.pipe(v.string(), v.minLength(1))),
        BETTER_AUTH_URL: v.pipe(
            v.optional(v.pipe(v.string(), v.url())),
            v.transform((value) => value ?? DEFAULT_APP_URL)
        ),
        BETTER_AUTH_SECRET: v.pipe(
            v.optional(v.pipe(v.string(), v.minLength(32))),
            v.transform((value) => value ?? DEFAULT_AUTH_SECRET)
        ),
        RAURUS_SETUP_TOKEN: v.optional(v.pipe(v.string(), v.minLength(1))),
        NODE_ENV: v.optional(v.string()),
    },
    runtimeEnv: { ...import.meta.env, ...process.env },
    emptyStringAsUndefined: true,
});

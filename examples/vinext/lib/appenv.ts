import { createEnv } from "@t3-oss/env-core";
import { env as cloudflareEnv } from "cloudflare:workers";
import * as v from "valibot";

export const appenv = createEnv({
    server: {
        BETTER_AUTH_SECRET: v.pipe(v.string(), v.minLength(32)),
        RAURUS_SIGNING_SECRET: v.pipe(v.string(), v.minLength(1)),
        RAURUS_SETUP_TOKEN: v.optional(v.pipe(v.string(), v.minLength(1))),
        NODE_ENV: v.optional(v.string()),
    },
    runtimeEnv: {
        BETTER_AUTH_SECRET: cloudflareEnv.BETTER_AUTH_SECRET,
        RAURUS_SIGNING_SECRET: cloudflareEnv.RAURUS_SIGNING_SECRET,
        RAURUS_SETUP_TOKEN: cloudflareEnv.RAURUS_SETUP_TOKEN,
        NODE_ENV: cloudflareEnv.NODE_ENV,
    },
    emptyStringAsUndefined: true,
});

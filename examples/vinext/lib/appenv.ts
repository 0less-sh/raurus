import { createEnv } from "@t3-oss/env-core";
import { type } from "arktype";
import { env as cloudflareEnv } from "cloudflare:workers";

export const appenv = createEnv({
    server: {
        BETTER_AUTH_SECRET: type("string >= 32"),
        RAURUS_SIGNING_SECRET: type("string > 0"),
        RAURUS_SETUP_TOKEN: type("string > 0 | undefined"),
        NODE_ENV: type("string | undefined"),
    },
    runtimeEnv: {
        BETTER_AUTH_SECRET: cloudflareEnv.BETTER_AUTH_SECRET,
        RAURUS_SIGNING_SECRET: cloudflareEnv.RAURUS_SIGNING_SECRET,
        RAURUS_SETUP_TOKEN: cloudflareEnv.RAURUS_SETUP_TOKEN,
        NODE_ENV: cloudflareEnv.NODE_ENV,
    },
    emptyStringAsUndefined: true,
});

import { createEnv } from "@t3-oss/env-core";
import { type } from "arktype";

const runtimeEnv = typeof process === "undefined" ? {} : { ...process.env };

export const env = createEnv({
    server: {
        BETTER_AUTH_URL: type("string.url | undefined"),
        BETTER_AUTH_SECRET: type("string >= 32 | undefined"),
        RAURUS_SETUP_TOKEN: type("string > 0 | undefined"),
    },
    runtimeEnv,
    emptyStringAsUndefined: true,
});

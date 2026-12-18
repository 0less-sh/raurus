import { createEnv } from "@t3-oss/env-core";
import { type } from "arktype";

const runtimeEnv = typeof process === "undefined" ? {} : { ...process.env };

export const env = createEnv({
    server: {
        RAURUS_SIGNING_SECRET: type("string > 0 | undefined"),
    },
    runtimeEnv,
    emptyStringAsUndefined: true,
});

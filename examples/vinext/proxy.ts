import { createRaurusPathnameRequestHeaders } from "@raurus/vinext/server";
import createMiddleware from "next-intl/middleware";
import { NextRequest } from "next/server";

import { routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

export const config = {
    matcher: ["/((?!_raurus|_next|favicon.ico|.*\\..*).*)"],
};

export const proxy = (request: NextRequest) => {
    const { pathname } = new URL(request.url);
    const headers = createRaurusPathnameRequestHeaders(
        pathname,
        request.headers
    );
    const requestWithPathname = new NextRequest(request, { headers });

    // Vinext's `next/server` shim and next-intl's upstream NextRequest types
    // describe the same runtime request; adapt across the type-only mismatch.
    return handleI18nRouting(
        requestWithPathname as unknown as Parameters<
            typeof handleI18nRouting
        >[0]
    );
};

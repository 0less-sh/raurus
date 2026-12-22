import { createRaurusPathnameRequestHeaders } from "@raurus/vinext/server";
import { NextResponse } from "next/server";

export const config = {
    matcher: ["/((?!_raurus|_next|favicon.ico).*)"],
};

export const proxy = (request: Request): NextResponse => {
    const { pathname } = new URL(request.url);
    const headers = createRaurusPathnameRequestHeaders(
        pathname,
        request.headers
    );
    return NextResponse.next({ request: { headers } });
};

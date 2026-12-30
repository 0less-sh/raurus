import handler from "@tanstack/react-start/server-entry";

import { paraglideMiddleware } from "./paraglide/server.js";

export default {
    fetch(request: Request): Promise<Response> {
        // TanStack Router owns URL rewriting via rewrite.input/output, so keep
        // the original request URL and let Paraglide only set request locale.
        return paraglideMiddleware(request, () => handler.fetch(request));
    },
};

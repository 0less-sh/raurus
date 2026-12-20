import { createFileRoute } from "@tanstack/react-router";

import { getTanStackStartRaurusBackend } from "@/lib/raurus-server";

const backend = getTanStackStartRaurusBackend();

export const Route = createFileRoute("/_raurus/$")({
    server: {
        handlers: {
            GET: ({ request }) => backend.adminFetch(request),
            POST: ({ request }) => backend.adminFetch(request),
        },
    },
});

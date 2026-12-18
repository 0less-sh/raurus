import { createFileRoute } from "@tanstack/react-router";

import { getTanStackStartRaurusBackend } from "@/lib/raurus-server";

const backend = getTanStackStartRaurusBackend();

export const Route = createFileRoute("/_raurus/api/$")({
    server: {
        handlers: {
            GET: ({ request }) => backend.fetch(request),
            POST: ({ request }) => backend.fetch(request),
            PUT: ({ request }) => backend.fetch(request),
            DELETE: ({ request }) => backend.fetch(request),
        },
    },
});

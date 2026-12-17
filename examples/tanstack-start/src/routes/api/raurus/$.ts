import { createFileRoute } from "@tanstack/react-router";

import { createTanStackStartRaurusBackend } from "@/lib/raurus-server";

const backend = createTanStackStartRaurusBackend();

export const Route = createFileRoute("/api/raurus/$")({
    server: {
        handlers: {
            GET: ({ request }) => backend.fetch(request),
            POST: ({ request }) => backend.fetch(request),
            PUT: ({ request }) => backend.fetch(request),
            DELETE: ({ request }) => backend.fetch(request),
        },
    },
});

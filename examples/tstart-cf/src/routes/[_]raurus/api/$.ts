import { createFileRoute } from "@tanstack/react-router";

import { raurus } from "@/lib/raurus";

export const Route = createFileRoute("/_raurus/api/$")({
    server: {
        handlers: {
            GET: ({ request }) => raurus.fetch(request),
            POST: ({ request }) => raurus.fetch(request),
            PUT: ({ request }) => raurus.fetch(request),
            DELETE: ({ request }) => raurus.fetch(request),
        },
    },
});

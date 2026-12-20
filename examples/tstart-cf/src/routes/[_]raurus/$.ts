import { createFileRoute } from "@tanstack/react-router";

import { raurus } from "@/lib/raurus";

export const Route = createFileRoute("/_raurus/$")({
    server: {
        handlers: {
            GET: ({ request }) => raurus.fetch(request),
            POST: ({ request }) => raurus.fetch(request),
        },
    },
});

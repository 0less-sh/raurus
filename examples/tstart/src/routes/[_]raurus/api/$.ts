import { createFileRoute } from "@tanstack/react-router";

import { raurus } from "@/lib/raurus";

export const Route = createFileRoute("/_raurus/api/$")({
    server: {
        handlers: {
            ANY: ({ request }) => raurus.fetch(request),
        },
    },
});

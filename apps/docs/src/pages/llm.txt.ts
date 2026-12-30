import type { APIRoute } from "astro";

import { docsLlms } from "@/lib/source";

export const prerender = true;

// `/llm.txt` mirrors `/llms.txt` as a convenience alias.
export const GET: APIRoute = async () => {
    const response = await docsLlms.serve("/llms.txt");

    return response ?? new Response(null, { status: 404 });
};

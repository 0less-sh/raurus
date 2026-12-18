import { getVinextRaurusBackend } from "@/lib/raurus-server";

const backend = getVinextRaurusBackend();

export const GET = (request: Request): Promise<Response> =>
    backend.adminFetch(request);

export const POST = (request: Request): Promise<Response> =>
    backend.adminFetch(request);

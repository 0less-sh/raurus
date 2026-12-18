import { getVinextRaurusBackend } from "@/lib/raurus-server";

const backend = getVinextRaurusBackend();

export const GET = (request: Request): Promise<Response> =>
    backend.fetch(request);

export const POST = (request: Request): Promise<Response> =>
    backend.fetch(request);

export const PUT = (request: Request): Promise<Response> =>
    backend.fetch(request);

export const DELETE = (request: Request): Promise<Response> =>
    backend.fetch(request);

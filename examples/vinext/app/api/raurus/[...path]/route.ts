import { createVinextRaurusBackend } from "@/lib/raurus-server";

const backend = createVinextRaurusBackend();

export const GET = (request: Request): Promise<Response> =>
    backend.fetch(request);

export const POST = (request: Request): Promise<Response> =>
    backend.fetch(request);

export const PUT = (request: Request): Promise<Response> =>
    backend.fetch(request);

export const DELETE = (request: Request): Promise<Response> =>
    backend.fetch(request);

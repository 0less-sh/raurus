import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

import { raurus } from "./server/raurus.mjs";

const PORT = 3003;
const PRODUCTION =
    process.argv.includes("--production") ||
    process.env.NODE_ENV === "production";
const ROOT = import.meta.dirname;
const DIST_DIR = path.join(ROOT, "dist");

const MIME_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".gif": "image/gif",
    ".html": "text/html; charset=utf-8",
    ".ico": "image/x-icon",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".map": "application/json; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
    ".webp": "image/webp",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
};

const isRaurusRequest = (pathname) =>
    pathname === "/_raurus" || pathname.startsWith("/_raurus/");

const toWebRequest = async (request) => {
    const host = request.headers.host ?? `localhost:${PORT}`;
    const url = new URL(request.url ?? "/", `http://${host}`);
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
        if (value === undefined) {
            continue;
        }
        if (Array.isArray(value)) {
            for (const item of value) {
                headers.append(name, item);
            }
        } else {
            headers.set(name, value);
        }
    }

    const method = request.method ?? "GET";
    let body;
    if (method !== "GET" && method !== "HEAD") {
        const chunks = [];
        for await (const chunk of request) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        if (chunks.length > 0) {
            body = new Uint8Array(Buffer.concat(chunks));
        }
    }

    return new Request(url, {
        method,
        headers,
        ...(body === undefined ? {} : { body }),
    });
};

const writeWebResponse = async (response, webResponse) => {
    response.statusCode = webResponse.status;
    if (webResponse.statusText.length > 0) {
        response.statusMessage = webResponse.statusText;
    }
    for (const [name, value] of webResponse.headers.entries()) {
        if (name.toLowerCase() !== "set-cookie") {
            response.setHeader(name, value);
        }
    }
    const cookies =
        typeof webResponse.headers.getSetCookie === "function"
            ? webResponse.headers.getSetCookie()
            : [];
    if (cookies.length > 0) {
        response.setHeader("set-cookie", cookies);
    }
    if (webResponse.body === null) {
        response.end();
        return;
    }
    response.end(Buffer.from(await webResponse.arrayBuffer()));
};

const serveStatic = async (request, response, url, pathname) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, {
            "content-type": "text/plain; charset=utf-8",
        });
        response.end("Method not allowed.");
        return;
    }

    const relative =
        pathname === "/" ? "index.html" : pathname.replace(/^\/+/u, "");
    const target = path.resolve(DIST_DIR, relative);
    if (target !== DIST_DIR && !target.startsWith(`${DIST_DIR}${path.sep}`)) {
        response.writeHead(403, {
            "content-type": "text/plain; charset=utf-8",
        });
        response.end("Forbidden.");
        return;
    }

    let content;
    try {
        content = await readFile(target);
    } catch {
        content = null;
    }
    if (content === null) {
        response.writeHead(404, {
            "content-type": "text/plain; charset=utf-8",
        });
        response.end("Not found. Run `pnpm build` before `pnpm start`.");
        return;
    }

    const contentType =
        MIME_TYPES[path.extname(target).toLowerCase()] ??
        "application/octet-stream";
    response.writeHead(200, { "content-type": contentType });
    response.end(request.method === "HEAD" ? undefined : content);
};

let vite;

const handleRequest = async (request, response) => {
    const url = new URL(
        request.url ?? "/",
        `http://${request.headers.host ?? `localhost:${PORT}`}`
    );

    if (isRaurusRequest(url.pathname)) {
        const webResponse = await raurus.fetch(await toWebRequest(request));
        await writeWebResponse(response, webResponse);
        return;
    }

    if (vite !== undefined) {
        await new Promise((resolve) => {
            vite.middlewares(request, response, () => {
                response.writeHead(404, {
                    "content-type": "text/plain; charset=utf-8",
                });
                response.end("Not found.");
                resolve();
            });
            response.on("finish", resolve);
        });
        return;
    }

    let pathname;
    try {
        pathname = decodeURIComponent(url.pathname);
    } catch {
        response.writeHead(400, {
            "content-type": "text/plain; charset=utf-8",
        });
        response.end("Bad request.");
        return;
    }
    await serveStatic(request, response, url, pathname);
};

const server = createServer((request, response) => {
    handleRequest(request, response).catch((error) => {
        console.error(error);
        if (!response.headersSent) {
            response.writeHead(500, {
                "content-type": "text/plain; charset=utf-8",
            });
        }
        response.end("Internal server error.");
    });
});

if (!PRODUCTION) {
    const { createServer: createViteServer } = await import("vite");
    vite = await createViteServer({
        root: ROOT,
        appType: "mpa",
        server: {
            middlewareMode: true,
            hmr: { server },
        },
    });
}

server.listen(PORT, () => {
    const mode = PRODUCTION ? "production" : "development";
    console.log(
        `Plain HTML with server example listening on http://localhost:${PORT} (${mode})`
    );
});

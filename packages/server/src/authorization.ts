export const RAURUS_OPERATION_ENUM = {
    PAGE_READ: "page:read",
    PAGE_DRAFT_READ: "page:draft:read",
    PAGE_PUBLISH: "page:publish",
    PLACEHOLDER_WRITE: "placeholder:write",
    PLACEHOLDER_DELETE: "placeholder:delete",
    ASSET_CREATE: "asset:create",
    ASSET_COMPLETE: "asset:complete",
    ASSET_READ: "asset:read",
    ASSET_DELETE: "asset:delete",
    DOCS_READ: "docs:read",
} as const;

export type RaurusOperation =
    (typeof RAURUS_OPERATION_ENUM)[keyof typeof RAURUS_OPERATION_ENUM];

export const RAURUS_OPERATIONS = [
    RAURUS_OPERATION_ENUM.PAGE_READ,
    RAURUS_OPERATION_ENUM.PAGE_DRAFT_READ,
    RAURUS_OPERATION_ENUM.PAGE_PUBLISH,
    RAURUS_OPERATION_ENUM.PLACEHOLDER_WRITE,
    RAURUS_OPERATION_ENUM.PLACEHOLDER_DELETE,
    RAURUS_OPERATION_ENUM.ASSET_CREATE,
    RAURUS_OPERATION_ENUM.ASSET_COMPLETE,
    RAURUS_OPERATION_ENUM.ASSET_READ,
    RAURUS_OPERATION_ENUM.ASSET_DELETE,
    RAURUS_OPERATION_ENUM.DOCS_READ,
] as const satisfies readonly RaurusOperation[];

export const AUTHORIZE_STATUSES = [401, 403] as const;

export type AuthorizeStatus = (typeof AUTHORIZE_STATUSES)[number];

export interface AuthorizeInput {
    request: Request;
    operation: RaurusOperation;
    pageId?: string;
    placeholderId?: string;
    assetId?: string;
}

export type AuthorizeResult =
    | { allowed: true }
    | { allowed: false; status?: AuthorizeStatus };

export type RaurusAuthorization = (
    input: AuthorizeInput
) => AuthorizeResult | Promise<AuthorizeResult>;

export interface MatchedOperation {
    operation: RaurusOperation;
    pageId?: string;
    placeholderId?: string;
    assetId?: string;
}

const isMutation = (operation: RaurusOperation): boolean =>
    operation !== RAURUS_OPERATION_ENUM.PAGE_READ &&
    operation !== RAURUS_OPERATION_ENUM.PAGE_DRAFT_READ &&
    operation !== RAURUS_OPERATION_ENUM.ASSET_READ &&
    operation !== RAURUS_OPERATION_ENUM.DOCS_READ;

export const normalizeTrustedOrigins = (
    origins: readonly string[] | undefined
): readonly string[] => {
    if (origins === undefined) {
        return [];
    }

    const normalized: string[] = [];

    for (const origin of origins) {
        let parsed: URL;

        try {
            parsed = new URL(origin);
        } catch {
            throw new TypeError(`Invalid trusted origin: ${origin}`);
        }

        if (parsed.origin === "null") {
            throw new TypeError(`Invalid trusted origin: ${origin}`);
        }

        if (!normalized.includes(parsed.origin)) {
            normalized.push(parsed.origin);
        }
    }

    return normalized;
};

export const isWithinBasePath = (pathname: string, basePath: string): boolean =>
    basePath === "/"
        ? pathname.startsWith("/")
        : pathname === basePath || pathname.startsWith(`${basePath}/`);

export const isCrossOriginUnsafeRequest = (
    request: Request,
    trustedOrigins: readonly string[]
): boolean => {
    const method = request.method.toUpperCase();

    if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
        return false;
    }

    const originHeader = request.headers.get("origin");

    if (originHeader !== null) {
        let origin: string;

        try {
            ({ origin } = new URL(originHeader));
        } catch {
            return true;
        }

        if (origin === "null") {
            return true;
        }

        const requestOrigin = new URL(request.url).origin;

        if (origin === requestOrigin || trustedOrigins.includes(origin)) {
            return false;
        }

        return true;
    }

    const fetchSite = request.headers.get("sec-fetch-site");

    return fetchSite === "cross-site" || fetchSite === "same-site";
};

export interface DocsPathOptions {
    path?: string;
    specPath?: string;
}

const resolveDocsOperation = (
    pathname: string,
    basePath: string,
    docs: DocsPathOptions | false,
    method: string
): MatchedOperation | null | "not-docs" => {
    if (docs === false) {
        return "not-docs";
    }

    const docsPath = joinPath(basePath, normalizePath(docs.path ?? "/docs"));

    const specPath = joinPath(
        basePath,
        normalizePath(docs.specPath ?? "/spec.json")
    );

    if (pathname !== docsPath && pathname !== specPath) {
        return "not-docs";
    }

    return method === "GET"
        ? { operation: RAURUS_OPERATION_ENUM.DOCS_READ }
        : null;
};

const resolvePagesOperation = (
    segments: readonly string[],
    method: string
): MatchedOperation | null => {
    const [first, pageId, third, placeholderId] = segments;

    if (first !== "pages" || pageId === undefined) {
        return null;
    }

    if (segments.length === 2 && method === "GET") {
        return { operation: RAURUS_OPERATION_ENUM.PAGE_READ, pageId };
    }

    if (segments.length === 3 && third === "draft" && method === "GET") {
        return { operation: RAURUS_OPERATION_ENUM.PAGE_DRAFT_READ, pageId };
    }

    if (segments.length === 3 && third === "publish" && method === "POST") {
        return { operation: RAURUS_OPERATION_ENUM.PAGE_PUBLISH, pageId };
    }

    if (
        segments.length !== 4 ||
        third !== "placeholders" ||
        placeholderId === undefined
    ) {
        return null;
    }

    if (method === "PUT") {
        return {
            operation: RAURUS_OPERATION_ENUM.PLACEHOLDER_WRITE,
            pageId,
            placeholderId,
        };
    }

    if (method === "DELETE") {
        return {
            operation: RAURUS_OPERATION_ENUM.PLACEHOLDER_DELETE,
            pageId,
            placeholderId,
        };
    }

    return null;
};

const resolveAssetsOperation = (
    segments: readonly string[],
    method: string
): MatchedOperation | null => {
    const [first, assetId, action] = segments;

    if (first !== "assets") {
        return null;
    }

    if (segments.length === 1) {
        return method === "POST"
            ? { operation: RAURUS_OPERATION_ENUM.ASSET_CREATE }
            : null;
    }

    if (assetId === undefined) {
        return null;
    }

    if (segments.length === 3 && action === "complete" && method === "POST") {
        return { operation: RAURUS_OPERATION_ENUM.ASSET_COMPLETE, assetId };
    }

    if (segments.length === 2 && method === "GET") {
        return { operation: RAURUS_OPERATION_ENUM.ASSET_READ, assetId };
    }

    if (segments.length === 2 && method === "DELETE") {
        return { operation: RAURUS_OPERATION_ENUM.ASSET_DELETE, assetId };
    }

    return null;
};

export const resolveOperation = (
    request: Request,
    basePath: string,
    docs: DocsPathOptions | false
): MatchedOperation | null => {
    const { pathname } = new URL(request.url);

    if (!isWithinBasePath(pathname, basePath)) {
        return null;
    }

    const method = request.method.toUpperCase();
    const docsResult = resolveDocsOperation(pathname, basePath, docs, method);

    if (docsResult !== "not-docs") {
        return docsResult;
    }

    let suffix: string;

    if (basePath === "/") {
        suffix = pathname;
    } else if (pathname === basePath) {
        suffix = "/";
    } else {
        suffix = pathname.slice(basePath.length);
    }

    const trimmed = suffix.replaceAll(/^\/+|\/+$/gu, "");

    if (trimmed.length === 0) {
        return null;
    }

    const segments: string[] = [];

    for (const raw of trimmed.split("/")) {
        if (raw.length === 0) {
            return null;
        }

        try {
            segments.push(decodeURIComponent(raw));
        } catch {
            return null;
        }
    }

    if (segments[0] === "pages") {
        return resolvePagesOperation(segments, method);
    }

    if (segments[0] === "assets") {
        return resolveAssetsOperation(segments, method);
    }

    return null;
};

export const authorizationResponse = (
    result: AuthorizeResult
): Response | null => {
    if (result.allowed) {
        return null;
    }

    const status = result.status ?? 401;
    const code = status === 403 ? "FORBIDDEN" : "UNAUTHORIZED";
    const message = status === 403 ? "Forbidden." : "Authentication required.";

    return Response.json({ error: { code, message } }, { status });
};

export const defaultAuthorizationResult = (
    operation: RaurusOperation,
    allowAnonymousWrites: boolean
): AuthorizeResult => {
    if (isMutation(operation) && !allowAnonymousWrites) {
        return { allowed: false, status: 401 };
    }

    return { allowed: true };
};

export const crossOriginResponse = (): Response =>
    Response.json(
        {
            error: {
                code: "FORBIDDEN",
                message: "Request blocked by cross-origin protection.",
            },
        },
        { status: 403 }
    );

const normalizePath = (path: string): `/${string}` => {
    const trimmed = path.trim();
    const prefixed = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    const normalized = prefixed.replace(/\/+$/u, "");

    return `/${normalized.replace(/^\/+/u, "")}`;
};

const joinPath = (base: string, sub: string): string => {
    if (base === "/") {
        return sub;
    }

    return sub === "/" ? base : `${base}${sub}`;
};

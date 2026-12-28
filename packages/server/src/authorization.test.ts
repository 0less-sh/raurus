// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import {
    AUTHORIZE_STATUSES,
    RAURUS_OPERATION_ENUM,
    RAURUS_OPERATIONS,
    authorizationResponse,
    crossOriginResponse,
    defaultAuthorizationResult,
    isCrossOriginUnsafeRequest,
    isWithinBasePath,
    normalizeTrustedOrigins,
    resolveOperation,
} from "./authorization";
import type { RaurusOperation } from "./authorization";

const API_BASE = "/_raurus/api";

const request = (
    path: string,
    method = "GET",
    headers?: HeadersInit,
    origin = "https://app.example"
) => {
    const init: RequestInit = { method };

    if (headers !== undefined) {
        init.headers = headers;
    }

    return new Request(`${origin}${path}`, init);
};

describe("server authorization helpers", () => {
    describe("operation constants", () => {
        it("lists every operation and authorize status once", () => {
            const enumValues = Object.values(RAURUS_OPERATION_ENUM);

            expect(RAURUS_OPERATIONS).toStrictEqual(enumValues);
            expect(new Set(RAURUS_OPERATIONS).size).toBe(enumValues.length);
            expect(AUTHORIZE_STATUSES).toStrictEqual([401, 403]);
        });
    });

    describe(normalizeTrustedOrigins, () => {
        it("returns an empty list when omitted", () => {
            expect(normalizeTrustedOrigins(undefined)).toStrictEqual([]);
        });

        it("normalizes, deduplicates, and preserves order", () => {
            expect(
                normalizeTrustedOrigins([
                    "https://one.example/path?q=1",
                    "https://two.example/",
                    "https://one.example",
                    "http://localhost:3000/",
                ])
            ).toStrictEqual([
                "https://one.example",
                "https://two.example",
                "http://localhost:3000",
            ]);
        });

        it("rejects malformed and opaque origins", () => {
            expect(() => normalizeTrustedOrigins(["not a url"])).toThrow(
                TypeError
            );
            expect(() =>
                normalizeTrustedOrigins(["data:text/html,hi"])
            ).toThrow("Invalid trusted origin");
        });
    });

    describe(isWithinBasePath, () => {
        it("matches all absolute paths under the root base path", () => {
            expect(isWithinBasePath("/", "/")).toBeTruthy();
            expect(isWithinBasePath("/anything", "/")).toBeTruthy();
            expect(isWithinBasePath("relative", "/")).toBeFalsy();
        });

        it("matches the base path exactly or as a path prefix", () => {
            expect(isWithinBasePath("/_raurus/api", API_BASE)).toBeTruthy();
            expect(
                isWithinBasePath("/_raurus/api/pages", API_BASE)
            ).toBeTruthy();
            expect(isWithinBasePath("/_raurus/api/", API_BASE)).toBeTruthy();
            expect(isWithinBasePath("/_raurus/apix", API_BASE)).toBeFalsy();
            expect(isWithinBasePath("/_raurus", API_BASE)).toBeFalsy();
        });
    });

    describe(isCrossOriginUnsafeRequest, () => {
        it("ignores safe HTTP methods", () => {
            for (const method of ["GET", "HEAD", "OPTIONS"]) {
                expect(
                    isCrossOriginUnsafeRequest(
                        request("/api", method, {
                            origin: "https://evil.example",
                            "sec-fetch-site": "cross-site",
                        }),
                        []
                    )
                ).toBeFalsy();
            }
        });

        it("allows same-origin and trusted-origin unsafe requests", () => {
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "POST", { origin: "https://app.example" }),
                    []
                )
            ).toBeFalsy();
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "PUT", {
                        origin: "https://trusted.example",
                    }),
                    ["https://trusted.example"]
                )
            ).toBeFalsy();
        });

        it("rejects cross-origin, malformed, null, and cross-site unsafe requests", () => {
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "POST", { origin: "https://evil.example" }),
                    []
                )
            ).toBeTruthy();
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "POST", { origin: "not a url" }),
                    []
                )
            ).toBeTruthy();
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "DELETE", { origin: "null" }),
                    []
                )
            ).toBeTruthy();
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "POST", { "sec-fetch-site": "cross-site" }),
                    []
                )
            ).toBeTruthy();
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "POST", { "sec-fetch-site": "same-site" }),
                    []
                )
            ).toBeTruthy();
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "POST", {
                        "sec-fetch-site": "same-origin",
                    }),
                    []
                )
            ).toBeFalsy();
            expect(
                isCrossOriginUnsafeRequest(
                    request("/api", "POST", { "sec-fetch-site": "none" }),
                    []
                )
            ).toBeFalsy();
        });
    });

    describe(resolveOperation, () => {
        it("resolves public docs and rejects non-GET docs", () => {
            expect(
                resolveOperation(request("/_raurus/api/docs"), API_BASE, {})
            ).toStrictEqual({ operation: "docs:read" });
            expect(
                resolveOperation(
                    request("/_raurus/api/spec.json"),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({ operation: "docs:read" });
            expect(
                resolveOperation(
                    request("/_raurus/api/docs", "POST"),
                    API_BASE,
                    {}
                )
            ).toBeNull();
            expect(
                resolveOperation(request("/_raurus/api/docs"), API_BASE, false)
            ).toBeNull();
        });

        it("resolves custom docs paths and rejects paths outside the base", () => {
            expect(
                resolveOperation(request("/custom/reference"), "/custom", {
                    path: "/reference",
                })
            ).toStrictEqual({ operation: "docs:read" });
            expect(
                resolveOperation(
                    request("/_raurus/api/pages/%2Fhome"),
                    "/_raurus/api",
                    {}
                )
            ).toStrictEqual({ operation: "page:read", pageId: "/home" });
            expect(
                resolveOperation(request("/other/pages/%2Fhome"), API_BASE, {})
            ).toBeNull();
            expect(
                resolveOperation(request("/_raurus/api"), API_BASE, {})
            ).toBeNull();
        });

        it("resolves page, draft, publish, placeholder, and asset operations", () => {
            expect(
                resolveOperation(
                    request("/_raurus/api/pages/%2Fabout/draft"),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({ operation: "page:draft:read", pageId: "/about" });
            expect(
                resolveOperation(
                    request("/_raurus/api/pages/%2Fabout/publish", "POST"),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({ operation: "page:publish", pageId: "/about" });
            expect(
                resolveOperation(
                    request(
                        "/_raurus/api/pages/%2Fabout/placeholders/hero%20one",
                        "PUT"
                    ),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({
                operation: "placeholder:write",
                pageId: "/about",
                placeholderId: "hero one",
            });
            expect(
                resolveOperation(
                    request(
                        "/_raurus/api/pages/%2Fabout/placeholders/hero",
                        "DELETE"
                    ),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({
                operation: "placeholder:delete",
                pageId: "/about",
                placeholderId: "hero",
            });
            expect(
                resolveOperation(
                    request("/_raurus/api/assets", "POST"),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({ operation: "asset:create" });
            expect(
                resolveOperation(
                    request("/_raurus/api/assets/asset-1/complete", "POST"),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({
                operation: "asset:complete",
                assetId: "asset-1",
            });
            expect(
                resolveOperation(
                    request("/_raurus/api/assets/asset-1"),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({ operation: "asset:read", assetId: "asset-1" });
            expect(
                resolveOperation(
                    request("/_raurus/api/assets/asset-1", "DELETE"),
                    API_BASE,
                    {}
                )
            ).toStrictEqual({ operation: "asset:delete", assetId: "asset-1" });
        });

        it("returns null for unknown routes, wrong methods, and malformed segments", () => {
            for (const entry of [
                request("/_raurus/api/unknown"),
                request("/_raurus/api/pages"),
                request("/_raurus/api/pages/%2Fabout", "POST"),
                request("/_raurus/api/pages/%2Fabout/draft", "PUT"),
                request("/_raurus/api/pages/%2Fabout/publish"),
                request("/_raurus/api/pages/%2Fabout/placeholders/hero"),
                request(
                    "/_raurus/api/pages/%2Fabout/placeholders/hero",
                    "POST"
                ),
                request("/_raurus/api/pages/%ZZ"),
                request("/_raurus/api/pages/%2Fabout//draft"),
                request("/_raurus/api/assets"),
                request("/_raurus/api/assets/asset-1", "POST"),
                request("/_raurus/api/assets/asset-1/complete"),
                request("/_raurus/api/assets/asset-1/complete", "PUT"),
                request("/_raurus/api/assets/asset-1/extra"),
            ]) {
                expect(resolveOperation(entry, API_BASE, {})).toBeNull();
            }
        });

        it("supports the root base path", () => {
            expect(
                resolveOperation(request("/pages/%2Fhome"), "/", {})
            ).toStrictEqual({ operation: "page:read", pageId: "/home" });
            expect(resolveOperation(request("/"), "/", {})).toBeNull();
        });
    });

    describe("authorization responses and default policy", () => {
        it("returns null for allowed results and JSON errors for denied results", async () => {
            expect(authorizationResponse({ allowed: true })).toBeNull();

            const unauthorized = authorizationResponse({ allowed: false });

            expect(unauthorized?.status).toBe(401);
            await expect(unauthorized?.json()).resolves.toStrictEqual({
                error: {
                    code: "UNAUTHORIZED",
                    message: "Authentication required.",
                },
            });

            const forbidden = authorizationResponse({
                allowed: false,
                status: 403,
            });

            expect(forbidden?.status).toBe(403);
            await expect(forbidden?.json()).resolves.toStrictEqual({
                error: { code: "FORBIDDEN", message: "Forbidden." },
            });
        });

        it("denies mutations without anonymous writes while allowing reads", () => {
            const mutations: RaurusOperation[] = [
                "page:publish",
                "placeholder:write",
                "placeholder:delete",
                "asset:create",
                "asset:complete",
                "asset:delete",
            ];

            const reads: RaurusOperation[] = [
                "page:read",
                "page:draft:read",
                "asset:read",
                "docs:read",
            ];

            for (const operation of mutations) {
                expect(
                    defaultAuthorizationResult(operation, false)
                ).toStrictEqual({ allowed: false, status: 401 });
                expect(
                    defaultAuthorizationResult(operation, true)
                ).toStrictEqual({ allowed: true });
            }

            for (const operation of reads) {
                expect(
                    defaultAuthorizationResult(operation, false)
                ).toStrictEqual({ allowed: true });
            }
        });

        it("builds a 403 cross-origin response", async () => {
            const response = crossOriginResponse();

            expect(response.status).toBe(403);
            await expect(response.json()).resolves.toStrictEqual({
                error: {
                    code: "FORBIDDEN",
                    message: "Request blocked by cross-origin protection.",
                },
            });
        });
    });
});

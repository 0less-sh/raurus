import { DatabaseSync } from "node:sqlite";

import {
    createRaurusTranslator,
    RAURUS_MESSAGE_KEY_ENUM,
} from "@raurus/shared";
import { describe, expect, it } from "vite-plus/test";

import type { PlaceholderData } from "../placeholders";
import { getSetCookieValues } from "../type-guards";
import type { JsonValue } from "../type-guards";
import { createRaurusAuth } from "./admin";
import type {
    RaurusAuth,
    RaurusAuthOptions,
    RaurusPasswordResetEmail,
} from "./admin";

const BASE_URL = "http://localhost:3000";
const ORIGIN = BASE_URL;
const SETUP_TOKEN = "test-setup-token";
const SECRET = "test-secret-value-that-is-long-enough-1234567890";

const formRequest = (
    path: string,
    fields: Record<string, string>,
    options: {
        cookie?: string;
        origin?: string | null;
        fetchSite?: string;
    } = {}
) => {
    const headers = new Headers({
        "content-type": "application/x-www-form-urlencoded",
    });

    if (options.cookie !== undefined) {
        headers.set("cookie", options.cookie);
    }

    if (options.origin !== null) {
        headers.set("origin", options.origin ?? ORIGIN);
    }

    if (options.fetchSite !== undefined) {
        headers.set("sec-fetch-site", options.fetchSite);
    }

    return new Request(`${BASE_URL}${path}`, {
        method: "POST",
        headers,
        body: new URLSearchParams(fields),
    });
};

const jsonBody = async (response: Response) => {
    const body: unknown = await response.json();

    return body;
};

const jsonRequest = (
    path: string,
    body: JsonValue,
    options: {
        method?: string;
        cookie?: string;
        origin?: string | null;
    } = {}
) => {
    const headers = new Headers({
        "content-type": "application/json",
    });

    if (options.cookie !== undefined) {
        headers.set("cookie", options.cookie);
    }

    if (options.origin !== null) {
        headers.set("origin", options.origin ?? ORIGIN);
    }

    return new Request(`${BASE_URL}${path}`, {
        method: options.method ?? "PUT",
        headers,
        body: JSON.stringify(body),
    });
};

const getRequest = (path: string, cookie?: string) => {
    const headers = new Headers();

    if (cookie !== undefined) {
        headers.set("cookie", cookie);
    }

    return new Request(`${BASE_URL}${path}`, { headers });
};

const cookiePair = (response: Response) => {
    const cookies = getSetCookieValues(response.headers);

    const sessionCookie = cookies.find((cookie) =>
        cookie.startsWith("raurus.session_token=")
    );

    return sessionCookie?.split(";")[0];
};

const setCookies = (response: Response) => getSetCookieValues(response.headers);

const expectRedirect = (
    response: Response,
    status: number,
    location: string
) => {
    expect(response.status).toBe(status);
    expect(response.headers.get("location")).toBe(location);
};

const expectStatus = (response: Response, status: number) => {
    expect(response.status).toBe(status);
};

const expectTextContains = async (response: Response, text: string) => {
    const body = await response.text();

    expect(body).toContain(text);
};

const expectSession = async (
    response: Response,
    expected: { authenticated: boolean; canEdit: boolean }
) => {
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual(expected);
};

const expectSessionCookie = (response: Response) => {
    const sessionCookie = setCookies(response).find((value) =>
        value.startsWith("raurus.session_token=")
    );

    expect(sessionCookie).toMatch(/raurus\.session_token=[^;]+/u);
    expect(sessionCookie).toContain("HttpOnly");
    expect(sessionCookie).toContain("SameSite=Lax");
};

const createTestAuth = async (overrides: Partial<RaurusAuthOptions> = {}) => {
    const database = new DatabaseSync(":memory:");

    const pages = new Map<string, PlaceholderData[]>([
        [
            "home",
            [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "<strong>Welcome</strong>",
                },
            ],
        ],
        [
            "about",
            [
                {
                    placeholder_id: "heading",
                    type: "link",
                    text: "About",
                    link: "https://example.com/about",
                },
            ],
        ],
    ]);

    const content = {
        listPages: () =>
            [...pages.entries()]
                .map(([pageId, placeholders]) => ({
                    pageId,
                    placeholderCount: placeholders.length,
                }))
                .toSorted((left, right) =>
                    left.pageId.localeCompare(right.pageId)
                ),
        listPlaceholders: (pageId: string) =>
            (pages.get(pageId) ?? []).map((item) => structuredClone(item)),
        savePlaceholder: (pageId: string, data: PlaceholderData) => {
            const current = pages.get(pageId) ?? [];
            pages.set(pageId, [
                ...current.filter(
                    (item) => item.placeholder_id !== data.placeholder_id
                ),
                structuredClone(data),
            ]);
        },
    };

    const instance = createRaurusAuth({
        database,
        content,
        path: "/_raurus",
        baseURL: BASE_URL,
        secret: SECRET,
        trustedOrigins: [ORIGIN],
        setupToken: SETUP_TOKEN,
        ...overrides,
    });

    await instance.ensureSchema();

    return { instance, database };
};

const completeSetup = async (
    instance: RaurusAuth,
    overrides: Record<string, string> = {},
    path = "/_raurus"
) => {
    const response = await instance.fetch(
        formRequest(`${path}/setup`, {
            token: SETUP_TOKEN,
            email: "owner@example.com",
            password: "password123",
            ...overrides,
        })
    );

    return { response, cookie: cookiePair(response) };
};

describe("createRaurusAuth routes", () => {
    it("redirects by setup and session state", async () => {
        const { instance } = await createTestAuth();

        expectRedirect(
            await instance.fetch(getRequest("/_raurus")),
            302,
            "/_raurus/setup"
        );
        expectRedirect(
            await instance.fetch(getRequest("/_raurus/login")),
            302,
            "/_raurus/setup"
        );
        expectRedirect(
            await instance.fetch(getRequest("/_raurus/dashboard")),
            302,
            "/_raurus/setup"
        );

        const setup = await instance.fetch(
            getRequest("/_raurus/setup?token=test-setup-token")
        );

        expectStatus(setup, 200);
        const setupHtml = await setup.clone().text();

        expect({
            token: setupHtml.includes('name="token"'),
            email: setupHtml.includes('name="email"'),
            password: setupHtml.includes('name="password"'),
            name: setupHtml.includes('name="name"'),
        }).toStrictEqual({
            token: true,
            email: true,
            password: true,
            name: false,
        });

        await expectTextContains(setup, "test-setup-token");

        expect({
            cache: setup.headers.get("cache-control"),
            csp: setup.headers
                .get("content-security-policy")
                ?.includes("default-src 'none'"),
        }).toStrictEqual({ cache: "no-store", csp: true });
    });

    it("creates the first owner once and wires the session cookie", async () => {
        const { instance } = await createTestAuth();

        const rejected = await instance.fetch(
            formRequest("/_raurus/setup", {
                token: "wrong-token",
                email: "owner@example.com",
                password: "password123",
            })
        );

        expectStatus(rejected, 400);

        const { response, cookie } = await completeSetup(instance);
        expectRedirect(response, 303, "/_raurus/dashboard");
        expectSessionCookie(response);

        expect(cookie).toMatch(/^raurus\.session_token=/u);

        await expectSession(
            await instance.fetch(getRequest("/_raurus/session", cookie)),
            { authenticated: true, canEdit: true }
        );
        await expectTextContains(
            await instance.fetch(getRequest("/_raurus/session")),
            '"authenticated":false'
        );

        const secondSetup = await completeSetup(instance);
        expectStatus(secondSetup.response, 409);
        expectRedirect(
            await instance.fetch(getRequest("/_raurus", cookie)),
            302,
            "/_raurus/dashboard"
        );
        expectRedirect(
            await instance.fetch(getRequest("/_raurus/setup", cookie)),
            302,
            "/_raurus/dashboard"
        );
    });

    it("allows only one concurrent first-user claim", async () => {
        const { instance } = await createTestAuth();

        const [first, second] = await Promise.all([
            instance.fetch(
                formRequest("/_raurus/setup", {
                    token: SETUP_TOKEN,
                    email: "owner@example.com",
                    password: "password123",
                })
            ),
            instance.fetch(
                formRequest("/_raurus/setup", {
                    token: SETUP_TOKEN,
                    email: "other@example.com",
                    password: "password123",
                })
            ),
        ]);

        expect(
            [first.status, second.status].toSorted((a, b) => a - b)
        ).toStrictEqual([303, 409]);
    });

    it("logs in, renders the dashboard, and logs out", async () => {
        const { instance } = await createTestAuth();
        const { cookie: setupCookie } = await completeSetup(instance);

        if (setupCookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const logout = await instance.fetch(
            formRequest("/_raurus/logout", {}, { cookie: setupCookie })
        );

        expectRedirect(logout, 303, "/_raurus/login");

        expect(setCookies(logout).join(";")).toContain("Max-Age=0");

        expectRedirect(
            await instance.fetch(getRequest("/_raurus")),
            302,
            "/_raurus/login"
        );
        expectRedirect(
            await instance.fetch(getRequest("/_raurus/dashboard?page=about")),
            302,
            "/_raurus/login?next=%2F_raurus%2Fdashboard%3Fpage%3Dabout"
        );

        const wrongLogin = await instance.fetch(
            formRequest("/_raurus/login", {
                email: "owner@example.com",
                password: "wrong-password",
                next: "/_raurus/dashboard",
            })
        );

        expectStatus(wrongLogin, 401);
        await expectTextContains(wrongLogin, "Invalid email or password.");

        const login = await instance.fetch(
            formRequest("/_raurus/login", {
                email: "owner@example.com",
                password: "password123",
                next: "/_raurus/dashboard?page=about",
            })
        );

        expectRedirect(login, 303, "/_raurus/dashboard?page=about");
        const loginCookie = cookiePair(login);

        if (loginCookie === undefined) {
            throw new Error("Missing login cookie");
        }

        const dashboard = await instance.fetch(
            getRequest("/_raurus/dashboard?page=about", loginCookie)
        );

        expectStatus(dashboard, 200);
        const dashboardHtml = await dashboard.text();
        const csp = dashboard.headers.get("content-security-policy") ?? "";

        expect({
            root: dashboardHtml.includes('id="raurus-dashboard-root"'),
            adminPath: dashboardHtml.includes('data-admin-path="/_raurus"'),
            email: dashboardHtml.includes('data-email="owner@example.com"'),
            loading: dashboardHtml.includes("Loading dashboard…"),
            script: dashboardHtml.includes('src="/_raurus/dashboard.js"'),
            scriptCsp: csp.includes("script-src 'self'"),
            connectCsp: csp.includes("connect-src 'self'"),
            imgCsp: csp.includes("img-src 'self' data: http: https:"),
        }).toStrictEqual({
            root: true,
            adminPath: true,
            email: true,
            loading: true,
            script: true,
            scriptCsp: true,
            connectCsp: true,
            imgCsp: true,
        });

        await expectSession(
            await instance.fetch(getRequest("/_raurus/session", loginCookie)),
            { authenticated: true, canEdit: true }
        );
    });

    it("localizes Admin copy and uses the configured Dashboard View site target", async () => {
        const translator = createRaurusTranslator({
            [RAURUS_MESSAGE_KEY_ENUM.ADMIN_VIEW_SITE]: "Website öffnen",
            [RAURUS_MESSAGE_KEY_ENUM.ADMIN_SETUP_TITLE]: "Raurus einrichten",
            [RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_LOADING]:
                "Dashboard wird geladen…",
            [RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_SEARCH_LABEL]:
                "Platzhalter nach ID suchen",
        });

        const { instance } = await createTestAuth({
            translator,
            viewSiteHref: "/docs/de/",
            adminLocale: "de",
        });

        const setupPage = await instance.fetch(
            getRequest(`/_raurus/setup?token=${SETUP_TOKEN}`)
        );

        const setupHtml = await setupPage.text();

        expect({
            status: setupPage.status,
            lang: setupHtml.includes('<html lang="de"'),
            heading: setupHtml.includes("Raurus einrichten"),
        }).toStrictEqual({ status: 200, lang: true, heading: true });

        const { cookie } = await completeSetup(instance);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const dashboard = await instance.fetch(
            getRequest("/_raurus/dashboard", cookie)
        );

        const dashboardHtml = await dashboard.text();

        expect({
            status: dashboard.status,
            viewSiteHref: dashboardHtml.includes(
                'data-view-site-href="/docs/de/"'
            ),
            loading: dashboardHtml.includes("Dashboard wird geladen…"),
            viewSiteMessage: dashboardHtml.includes("Website öffnen"),
            searchMessage: dashboardHtml.includes("Platzhalter nach ID suchen"),
        }).toStrictEqual({
            status: 200,
            viewSiteHref: true,
            loading: true,
            viewSiteMessage: true,
            searchMessage: true,
        });
    });

    it("serves the dashboard client bundle", async () => {
        const { instance } = await createTestAuth();

        const response = await instance.fetch(
            getRequest("/_raurus/dashboard.js")
        );

        expectStatus(response, 200);
        const script = await response.text();

        expect({
            contentType: response.headers.get("content-type"),
            cache: response.headers.get("cache-control"),
            hasDashboardApi: script.includes("/dashboard/api/pages"),
            hasSearchUi: script.includes("Search placeholders by ID"),
            hasAltField: script.includes("Alt text"),
            noReload: !script.includes("window.location.reload()"),
            bundled: script.length > 10_000,
        }).toStrictEqual({
            contentType: "text/javascript; charset=utf-8",
            cache: "no-store",
            hasDashboardApi: true,
            hasSearchUi: true,
            hasAltField: true,
            noReload: true,
            bundled: true,
        });
    });

    it("serves dashboard page and placeholder data through the dashboard API", async () => {
        const { instance } = await createTestAuth();
        const { cookie } = await completeSetup(instance);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const unauthorized = await instance.fetch(
            getRequest("/_raurus/dashboard/api/pages")
        );

        expect({
            status: unauthorized.status,
            body: await jsonBody(unauthorized),
        }).toStrictEqual({
            status: 401,
            body: {
                error: {
                    code: "UNAUTHORIZED",
                    message: "Authentication required.",
                },
            },
        });

        const pages = await instance.fetch(
            getRequest("/_raurus/dashboard/api/pages", cookie)
        );

        expect({
            status: pages.status,
            body: await jsonBody(pages),
        }).toStrictEqual({
            status: 200,
            body: {
                pages: [
                    { pageId: "about", placeholderCount: 1 },
                    { pageId: "home", placeholderCount: 1 },
                ],
            },
        });

        const placeholders = await instance.fetch(
            getRequest("/_raurus/dashboard/api/pages/home/placeholders", cookie)
        );

        expect({
            status: placeholders.status,
            body: await jsonBody(placeholders),
        }).toStrictEqual({
            status: 200,
            body: {
                pageId: "home",
                placeholders: [
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "<strong>Welcome</strong>",
                    },
                ],
            },
        });

        const wrongMethod = await instance.fetch(
            new Request(`${BASE_URL}/_raurus/dashboard/api/pages`, {
                method: "POST",
                headers: { cookie },
            })
        );

        expect({
            status: wrongMethod.status,
            body: await jsonBody(wrongMethod),
        }).toStrictEqual({
            status: 405,
            body: {
                error: {
                    code: "METHOD_NOT_ALLOWED",
                    message: "Use GET for this dashboard API route.",
                },
            },
        });

        const missing = await instance.fetch(
            getRequest("/_raurus/dashboard/api/unknown", cookie)
        );

        expect({
            status: missing.status,
            body: await jsonBody(missing),
        }).toStrictEqual({
            status: 404,
            body: {
                error: { code: "NOT_FOUND", message: "Not found." },
            },
        });
    });

    it("saves edited placeholders through the dashboard API", async () => {
        const { instance } = await createTestAuth();
        const { cookie } = await completeSetup(instance);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const saved = await instance.fetch(
            jsonRequest(
                "/_raurus/dashboard/api/pages/home/placeholders/hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "<strong>Updated</strong>",
                },
                { cookie }
            )
        );

        expect({
            status: saved.status,
            body: await jsonBody(saved),
        }).toStrictEqual({
            status: 200,
            body: {
                placeholder_id: "hero",
                type: "text",
                content: "<strong>Updated</strong>",
            },
        });

        const updated = await instance.fetch(
            getRequest("/_raurus/dashboard/api/pages/home/placeholders", cookie)
        );

        expect({
            status: updated.status,
            body: await jsonBody(updated),
        }).toStrictEqual({
            status: 200,
            body: {
                pageId: "home",
                placeholders: [
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "<strong>Updated</strong>",
                    },
                ],
            },
        });

        const crossSite = await instance.fetch(
            jsonRequest(
                "/_raurus/dashboard/api/pages/home/placeholders/hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Blocked",
                },
                { cookie, origin: "https://evil.example" }
            )
        );

        expect({
            status: crossSite.status,
            body: await jsonBody(crossSite),
        }).toStrictEqual({
            status: 403,
            body: {
                error: {
                    code: "FORBIDDEN",
                    message: "Cross-site requests cannot edit placeholders.",
                },
            },
        });

        const unsafeImage = await instance.fetch(
            jsonRequest(
                "/_raurus/dashboard/api/pages/home/placeholders/photo",
                {
                    placeholder_id: "photo",
                    type: "image",
                    url: "data:text/html,<p>x</p>",
                    alt: "Unsafe",
                },
                { cookie }
            )
        );

        expect({
            status: unsafeImage.status,
            body: await jsonBody(unsafeImage),
        }).toStrictEqual({
            status: 400,
            body: {
                error: {
                    code: "BAD_REQUEST",
                    message: "Image URL is not allowed.",
                },
            },
        });

        const mismatch = await instance.fetch(
            jsonRequest(
                "/_raurus/dashboard/api/pages/home/placeholders/hero",
                {
                    placeholder_id: "other",
                    type: "text",
                    content: "Mismatch",
                },
                { cookie }
            )
        );

        expect({
            status: mismatch.status,
            body: await jsonBody(mismatch),
        }).toStrictEqual({
            status: 400,
            body: {
                error: {
                    code: "BAD_REQUEST",
                    message: "placeholder_id must match the URL.",
                },
            },
        });
    });

    it("saves image alt text through the dashboard API", async () => {
        const { instance } = await createTestAuth();
        const { cookie } = await completeSetup(instance);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const saved = await instance.fetch(
            jsonRequest(
                "/_raurus/dashboard/api/pages/home/placeholders/photo",
                {
                    placeholder_id: "photo",
                    type: "image",
                    url: "https://cdn.example/photo.png",
                    alt: "Owner photo",
                },
                { cookie }
            )
        );

        const listed = await instance.fetch(
            getRequest("/_raurus/dashboard/api/pages/home/placeholders", cookie)
        );

        expect({
            saved: {
                status: saved.status,
                body: await jsonBody(saved),
            },
            listed: {
                status: listed.status,
                body: await jsonBody(listed),
            },
        }).toStrictEqual({
            saved: {
                status: 200,
                body: {
                    placeholder_id: "photo",
                    type: "image",
                    url: "https://cdn.example/photo.png",
                    alt: "Owner photo",
                },
            },
            listed: {
                status: 200,
                body: {
                    pageId: "home",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "<strong>Welcome</strong>",
                        },
                        {
                            placeholder_id: "photo",
                            type: "image",
                            url: "https://cdn.example/photo.png",
                            alt: "Owner photo",
                        },
                    ],
                },
            },
        });
    });

    it("validates dashboard API request bodies and origins", async () => {
        const { instance } = await createTestAuth();
        const { cookie } = await completeSetup(instance);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const missingOrigin = await instance.fetch(
            jsonRequest(
                "/_raurus/dashboard/api/pages/home/placeholders/hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "No origin",
                },
                { cookie, origin: null }
            )
        );

        expect({
            status: missingOrigin.status,
            body: await jsonBody(missingOrigin),
        }).toStrictEqual({
            status: 403,
            body: {
                error: {
                    code: "FORBIDDEN",
                    message: "Cross-site requests cannot edit placeholders.",
                },
            },
        });

        const wrongContentType = await instance.fetch(
            new Request(
                `${BASE_URL}/_raurus/dashboard/api/pages/home/placeholders/hero`,
                {
                    method: "PUT",
                    headers: {
                        cookie,
                        origin: ORIGIN,
                        "content-type": "text/plain",
                    },
                    body: "{}",
                }
            )
        );

        expect({
            status: wrongContentType.status,
            body: await jsonBody(wrongContentType),
        }).toStrictEqual({
            status: 415,
            body: {
                error: {
                    code: "UNSUPPORTED_MEDIA_TYPE",
                    message: "Send JSON to the Raurus dashboard API.",
                },
            },
        });

        const invalidJson = await instance.fetch(
            new Request(
                `${BASE_URL}/_raurus/dashboard/api/pages/home/placeholders/hero`,
                {
                    method: "PUT",
                    headers: {
                        cookie,
                        origin: ORIGIN,
                        "content-type": "application/json",
                    },
                    body: "{",
                }
            )
        );

        expect({
            status: invalidJson.status,
            body: await jsonBody(invalidJson),
        }).toStrictEqual({
            status: 400,
            body: {
                error: {
                    code: "BAD_REQUEST",
                    message: "Request body is not valid JSON.",
                },
            },
        });

        const invalidData = await instance.fetch(
            jsonRequest(
                "/_raurus/dashboard/api/pages/home/placeholders/hero",
                {
                    placeholder_id: "hero",
                    type: "video",
                    content: "Invalid type",
                },
                { cookie }
            )
        );

        expect({
            status: invalidData.status,
            body: await jsonBody(invalidData),
        }).toStrictEqual({
            status: 400,
            body: {
                error: {
                    code: "BAD_REQUEST",
                    message: "Placeholder data is invalid.",
                },
            },
        });
    });

    it("decodes encoded page and placeholder IDs in the dashboard API", async () => {
        const pageId = "/docs/getting started";
        const placeholderId = "hero/banner";

        let stored: PlaceholderData[] = [
            {
                placeholder_id: placeholderId,
                type: "text",
                content: "Original",
            },
        ];

        const { instance } = await createTestAuth({
            content: {
                listPages: () => [{ pageId, placeholderCount: 1 }],
                listPlaceholders: (requestedPageId) =>
                    requestedPageId === pageId ? stored : [],
                savePlaceholder: (requestedPageId, data) => {
                    if (requestedPageId === pageId) {
                        stored = [data];
                    }
                },
            },
        });

        const { cookie } = await completeSetup(instance);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const encodedPageId = encodeURIComponent(pageId);
        const encodedPlaceholderId = encodeURIComponent(placeholderId);

        const saved = await instance.fetch(
            jsonRequest(
                `/_raurus/dashboard/api/pages/${encodedPageId}/placeholders/${encodedPlaceholderId}`,
                {
                    placeholder_id: placeholderId,
                    type: "text",
                    content: "Updated",
                },
                { cookie }
            )
        );

        expect({
            status: saved.status,
            body: await jsonBody(saved),
        }).toStrictEqual({
            status: 200,
            body: {
                placeholder_id: placeholderId,
                type: "text",
                content: "Updated",
            },
        });

        const listed = await instance.fetch(
            getRequest(
                `/_raurus/dashboard/api/pages/${encodedPageId}/placeholders`,
                cookie
            )
        );

        expect({
            status: listed.status,
            body: await jsonBody(listed),
        }).toStrictEqual({
            status: 200,
            body: {
                pageId,
                placeholders: [
                    {
                        placeholder_id: placeholderId,
                        type: "text",
                        content: "Updated",
                    },
                ],
            },
        });
    });

    it("rejects cross-site admin form posts", async () => {
        const { instance } = await createTestAuth();

        const evilSetup = await instance.fetch(
            formRequest(
                "/_raurus/setup",
                {
                    token: SETUP_TOKEN,
                    email: "evil@example.com",
                    password: "password123",
                },
                { origin: "https://evil.example" }
            )
        );

        expect(evilSetup.status).toBe(403);

        const missingOrigin = await instance.fetch(
            formRequest(
                "/_raurus/setup",
                {
                    token: SETUP_TOKEN,
                    email: "owner@example.com",
                    password: "password123",
                },
                { origin: null }
            )
        );

        expect(missingOrigin.status).toBe(403);

        const { cookie } = await completeSetup(instance);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const crossSiteLogout = await instance.fetch(
            formRequest(
                "/_raurus/logout",
                {},
                { cookie, origin: "https://evil.example" }
            )
        );

        expect(crossSiteLogout.status).toBe(403);
    });

    it("shows recovery pages and sends reset links without revealing unknown emails", async () => {
        const sent: RaurusPasswordResetEmail[] = [];

        const { instance } = await createTestAuth({
            sendResetPassword: (message) => {
                sent.push(message);
            },
        });

        const { response: setupResponse } = await completeSetup(instance);
        const setupCookie = cookiePair(setupResponse);

        if (setupCookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        await instance.fetch(
            formRequest("/_raurus/logout", {}, { cookie: setupCookie })
        );

        const loginForm = await instance.fetch(getRequest("/_raurus/login"));
        expectStatus(loginForm, 200);
        const loginHtml = await loginForm.text();

        expect({
            forgot: loginHtml.includes("Forgot password?"),
            href: loginHtml.includes("/_raurus/forgot-password"),
        }).toStrictEqual({ forgot: true, href: true });

        const forgotForm = await instance.fetch(
            getRequest("/_raurus/forgot-password")
        );

        expectStatus(forgotForm, 200);
        await expectTextContains(forgotForm, "Send reset link");

        const requested = await instance.fetch(
            formRequest("/_raurus/forgot-password", {
                email: "owner@example.com",
            })
        );

        expectStatus(requested, 200);
        await expectTextContains(requested, "Check your email");

        expect(sent).toHaveLength(1);

        const unknown = await instance.fetch(
            formRequest("/_raurus/forgot-password", {
                email: "other@example.com",
            })
        );

        expectStatus(unknown, 200);
        await expectTextContains(unknown, "Check your email");

        expect(sent).toHaveLength(1);
    });

    it("resets the password with a one-time token and revokes sessions", async () => {
        const sent: RaurusPasswordResetEmail[] = [];

        const { instance } = await createTestAuth({
            sendResetPassword: (message) => {
                sent.push(message);
            },
        });

        const { response: setupResponse } = await completeSetup(instance);
        const setupCookie = cookiePair(setupResponse);

        if (setupCookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        await instance.fetch(
            formRequest("/_raurus/logout", {}, { cookie: setupCookie })
        );

        const requested = await instance.fetch(
            formRequest("/_raurus/forgot-password", {
                email: "owner@example.com",
            })
        );

        expectStatus(requested, 200);

        expect(sent).toHaveLength(1);

        const [message] = sent;

        if (message === undefined) {
            throw new Error("Missing password reset message");
        }

        const resetUrl = new URL(message.url);
        const resetToken = resetUrl.searchParams.get("token");

        expect({
            to: message.to,
            name: message.name,
            expiresInSeconds: message.expiresInSeconds,
            origin: resetUrl.origin,
            pathname: resetUrl.pathname,
            tokenMatches: resetToken === message.token,
        }).toStrictEqual({
            to: "owner@example.com",
            name: "owner",
            expiresInSeconds: 3600,
            origin: BASE_URL,
            pathname: "/_raurus/reset-password",
            tokenMatches: true,
        });

        if (resetToken === null) {
            throw new Error("Missing password reset token");
        }

        const login = await instance.fetch(
            formRequest("/_raurus/login", {
                email: "owner@example.com",
                password: "password123",
                next: "/_raurus/dashboard",
            })
        );

        const activeCookie = cookiePair(login);

        if (activeCookie === undefined) {
            throw new Error("Missing login cookie");
        }

        const resetForm = await instance.fetch(
            getRequest(
                `/_raurus/reset-password?token=${encodeURIComponent(resetToken)}`
            )
        );

        expectStatus(resetForm, 200);
        await expectTextContains(resetForm, "Update password");

        const reset = await instance.fetch(
            formRequest("/_raurus/reset-password", {
                token: resetToken,
                password: "new-password-123",
            })
        );

        expectRedirect(reset, 303, "/_raurus/login?reset=1");

        const loginAfterReset = await instance.fetch(
            getRequest("/_raurus/login?reset=1")
        );

        expectStatus(loginAfterReset, 200);
        await expectTextContains(
            loginAfterReset,
            "Password updated. Log in with your new password."
        );

        const reused = await instance.fetch(
            formRequest("/_raurus/reset-password", {
                token: resetToken,
                password: "another-password-123",
            })
        );

        expectStatus(reused, 400);
        await expectTextContains(reused, "invalid or expired");

        await expectSession(
            await instance.fetch(getRequest("/_raurus/session", activeCookie)),
            { authenticated: false, canEdit: false }
        );

        const oldLogin = await instance.fetch(
            formRequest("/_raurus/login", {
                email: "owner@example.com",
                password: "password123",
                next: "/_raurus/dashboard",
            })
        );

        expectStatus(oldLogin, 401);

        const newLogin = await instance.fetch(
            formRequest("/_raurus/login", {
                email: "owner@example.com",
                password: "new-password-123",
                next: "/_raurus/dashboard",
            })
        );

        expectRedirect(newLogin, 303, "/_raurus/dashboard");
    });

    it("uses the configured admin path for recovery routes and validates forms", async () => {
        const sent: RaurusPasswordResetEmail[] = [];

        const { instance } = await createTestAuth({
            path: "/admin",
            sendResetPassword: (message) => {
                sent.push(message);
            },
        });

        const { cookie: setupCookie } = await completeSetup(
            instance,
            {},
            "/admin"
        );

        if (setupCookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        await instance.fetch(
            formRequest("/admin/logout", {}, { cookie: setupCookie })
        );

        const loginForm = await instance.fetch(getRequest("/admin/login"));
        expectStatus(loginForm, 200);
        await expectTextContains(loginForm, "/admin/forgot-password");

        const malformed = await instance.fetch(
            formRequest("/admin/forgot-password", { email: "not-an-email" })
        );

        expectStatus(malformed, 400);

        const crossSite = await instance.fetch(
            formRequest(
                "/admin/forgot-password",
                { email: "owner@example.com" },
                { origin: "https://evil.example" }
            )
        );

        expectStatus(crossSite, 403);

        const missingOrigin = await instance.fetch(
            formRequest(
                "/admin/forgot-password",
                { email: "owner@example.com" },
                { origin: null }
            )
        );

        expectStatus(missingOrigin, 403);

        const requested = await instance.fetch(
            formRequest("/admin/forgot-password", {
                email: "owner@example.com",
            })
        );

        expectStatus(requested, 200);

        expect(sent).toHaveLength(1);

        const [message] = sent;

        if (message === undefined) {
            throw new Error("Missing password reset message");
        }

        const resetUrl = new URL(message.url);

        expect(resetUrl.pathname).toBe("/admin/reset-password");

        const resetToken = resetUrl.searchParams.get("token");

        if (resetToken === null) {
            throw new Error("Missing password reset token");
        }

        const shortPassword = await instance.fetch(
            formRequest("/admin/reset-password", {
                token: resetToken,
                password: "short",
            })
        );

        expectStatus(shortPassword, 400);

        const badToken = await instance.fetch(
            formRequest("/admin/reset-password", {
                token: "wrong-token",
                password: "password123",
            })
        );

        expectStatus(badToken, 400);

        const crossSiteReset = await instance.fetch(
            formRequest(
                "/admin/reset-password",
                { token: resetToken, password: "new-password-123" },
                { origin: "https://evil.example" }
            )
        );

        expectStatus(crossSiteReset, 403);

        const reset = await instance.fetch(
            formRequest("/admin/reset-password", {
                token: resetToken,
                password: "new-password-123",
            })
        );

        expectRedirect(reset, 303, "/admin/login?reset=1");
    });

    it("disables password recovery when no sender is configured", async () => {
        const { instance } = await createTestAuth();
        const { cookie: setupCookie } = await completeSetup(instance);

        if (setupCookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        await instance.fetch(
            formRequest("/_raurus/logout", {}, { cookie: setupCookie })
        );

        const loginForm = await instance.fetch(getRequest("/_raurus/login"));
        expectStatus(loginForm, 200);

        await expect(loginForm.text()).resolves.not.toContain(
            "/forgot-password"
        );

        const forgotGet = await instance.fetch(
            getRequest("/_raurus/forgot-password")
        );

        expectStatus(forgotGet, 503);
        await expectTextContains(forgotGet, "not configured");

        const forgotPost = await instance.fetch(
            formRequest("/_raurus/forgot-password", {
                email: "owner@example.com",
            })
        );

        expectStatus(forgotPost, 503);
    });

    it("rate limits password reset requests", async () => {
        const { instance } = await createTestAuth({
            sendResetPassword: () => {},
        });

        const { cookie: setupCookie } = await completeSetup(instance);

        if (setupCookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        await instance.fetch(
            formRequest("/_raurus/logout", {}, { cookie: setupCookie })
        );

        const forgotRequest = () =>
            formRequest("/_raurus/forgot-password", {
                email: "missing@example.com",
            });

        const responses = await Promise.all([
            instance.fetch(forgotRequest()),
            instance.fetch(forgotRequest()),
            instance.fetch(forgotRequest()),
            instance.fetch(forgotRequest()),
            instance.fetch(forgotRequest()),
            instance.fetch(forgotRequest()),
        ]);

        expect(
            responses
                .map((result) => result.status)
                .toSorted((left, right) => left - right)
        ).toStrictEqual([200, 200, 200, 200, 200, 429]);
    });

    it("recovers an expired first-user setup claim", async () => {
        const { instance } = await createTestAuth();
        const context = await instance.auth.$context;

        const reserved = await context.internalAdapter.reserveVerificationValue(
            {
                identifier: "raurus:setup-claim",
                value: "stale-setup",
                expiresAt: new Date(Date.now() - 1000),
            }
        );

        expect(reserved).toBeTruthy();

        const { response } = await completeSetup(instance);
        expectRedirect(response, 303, "/_raurus/dashboard");
    });

    it("redirects unsafe next values back to the dashboard", async () => {
        const { instance } = await createTestAuth();
        const { cookie } = await completeSetup(instance);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        await instance.fetch(formRequest("/_raurus/logout", {}, { cookie }));

        const login = await instance.fetch(
            formRequest("/_raurus/login", {
                email: "owner@example.com",
                password: "password123",
                next: "//evil.example/phish",
            })
        );

        expect(login.status).toBe(303);
        expect(login.headers.get("location")).toBe("/_raurus/dashboard");
    });

    it("does not expose an auth sign-up route", async () => {
        const { instance } = await createTestAuth();

        const response = await instance.fetch(
            new Request(`${BASE_URL}/_raurus/api/auth/sign-up/email`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    name: "Attacker",
                    email: "attacker@example.com",
                    password: "password123",
                }),
            })
        );

        expect(response.status).toBe(404);
    });
});

describe("createRaurusAuth authorize adapter", () => {
    it("allows public reads and denies writes and docs without a session", async () => {
        const { instance } = await createTestAuth();

        const pageRead = await instance.authorize({
            request: getRequest("/_raurus/api/pages/home"),
            operation: "page:read",
        });

        expect(pageRead.allowed).toBeTruthy();

        const write = await instance.authorize({
            request: new Request(
                `${BASE_URL}/_raurus/api/pages/home/placeholders/hero`,
                {
                    method: "PUT",
                }
            ),
            operation: "placeholder:write",
        });

        expect(write).toStrictEqual({ allowed: false, status: 401 });

        const docs = await instance.authorize({
            request: getRequest("/_raurus/api/docs"),
            operation: "docs:read",
        });

        expect(docs).toStrictEqual({ allowed: false, status: 401 });

        const { response } = await completeSetup(instance);
        const cookie = cookiePair(response);

        if (cookie === undefined) {
            throw new Error("Missing setup cookie");
        }

        const authedWrite = await instance.authorize({
            request: new Request(
                `${BASE_URL}/_raurus/api/pages/home/placeholders/hero`,
                { method: "PUT", headers: { cookie } }
            ),
            operation: "placeholder:write",
        });

        expect(authedWrite.allowed).toBeTruthy();

        const authedDocs = await instance.authorize({
            request: getRequest("/_raurus/api/docs", cookie),
            operation: "docs:read",
        });

        expect(authedDocs.allowed).toBeTruthy();
    });
});

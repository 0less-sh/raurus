import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vite-plus/test";

import { createRaurusAuth } from "./admin";
import type { RaurusAuth } from "./admin";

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
): Request => {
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

const getRequest = (path: string, cookie?: string): Request => {
    const headers = new Headers();
    if (cookie !== undefined) {
        headers.set("cookie", cookie);
    }
    return new Request(`${BASE_URL}${path}`, { headers });
};

const cookiePair = (response: Response): string | undefined => {
    const headers = response.headers as Headers & {
        getSetCookie?: () => string[];
    };
    const cookies =
        typeof headers.getSetCookie === "function"
            ? headers.getSetCookie()
            : (() => {
                  const single = response.headers.get("set-cookie");
                  return single === null ? [] : [single];
              })();
    const sessionCookie = cookies.find((cookie) =>
        cookie.startsWith("raurus.session_token=")
    );
    return sessionCookie?.split(";")[0];
};

const setCookies = (response: Response): string[] => {
    const headers = response.headers as Headers & {
        getSetCookie?: () => string[];
    };
    if (typeof headers.getSetCookie === "function") {
        return headers.getSetCookie();
    }
    const single = response.headers.get("set-cookie");
    return single === null ? [] : [single];
};

const expectRedirect = (
    response: Response,
    status: number,
    location: string
): void => {
    expect(response.status).toBe(status);
    expect(response.headers.get("location")).toBe(location);
};

const expectStatus = (response: Response, status: number): void => {
    expect(response.status).toBe(status);
};

const expectTextContains = async (
    response: Response,
    text: string
): Promise<void> => {
    const body = await response.text();
    expect(body).toContain(text);
};

const expectSession = async (
    response: Response,
    expected: { authenticated: boolean; canEdit: boolean }
): Promise<void> => {
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual(expected);
};

const expectSessionCookie = (response: Response): void => {
    const sessionCookie = setCookies(response).find((value) =>
        value.startsWith("raurus.session_token=")
    );
    expect(sessionCookie).toMatch(/raurus\.session_token=[^;]+/u);
    expect(sessionCookie).toContain("HttpOnly");
    expect(sessionCookie).toContain("SameSite=Lax");
};

const createTestAuth = async (): Promise<{
    instance: RaurusAuth;
    database: DatabaseSync;
}> => {
    const database = new DatabaseSync(":memory:");
    const content = {
        listPages: () => [
            { pageId: "home", placeholderCount: 1 },
            { pageId: "about", placeholderCount: 1 },
        ],
        listPlaceholders: (pageId: string) =>
            pageId === "home"
                ? [
                      {
                          placeholder_id: "hero",
                          type: "text" as const,
                          content: "<strong>Welcome</strong>",
                      },
                  ]
                : [
                      {
                          placeholder_id: "heading",
                          type: "link" as const,
                          text: "About",
                          link: "https://example.com/about",
                      },
                  ],
    };
    const instance = createRaurusAuth({
        database,
        content,
        path: "/_raurus",
        baseURL: BASE_URL,
        secret: SECRET,
        trustedOrigins: [ORIGIN],
        setupToken: SETUP_TOKEN,
    });
    await instance.ensureSchema();
    return { instance, database };
};

const completeSetup = async (
    instance: RaurusAuth,
    overrides: Record<string, string> = {}
): Promise<{
    response: Response;
    cookie: string | undefined;
}> => {
    const response = await instance.fetch(
        formRequest("/_raurus/setup", {
            token: SETUP_TOKEN,
            name: "Owner",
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
        await expectTextContains(setup.clone(), "test-setup-token");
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
                name: "Owner",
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
                    name: "Owner",
                    email: "owner@example.com",
                    password: "password123",
                })
            ),
            instance.fetch(
                formRequest("/_raurus/setup", {
                    token: SETUP_TOKEN,
                    name: "Other",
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

        // Log out to exercise the login path with no session.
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
        expect({
            signedIn: dashboardHtml.includes("Signed in as owner@example.com"),
            home: dashboardHtml.includes("home"),
            about: dashboardHtml.includes("about"),
            heading: dashboardHtml.includes("heading"),
            link: dashboardHtml.includes("https://example.com/about"),
            logout: dashboardHtml.includes("Log out"),
        }).toStrictEqual({
            signedIn: true,
            home: true,
            about: true,
            heading: true,
            link: true,
            logout: true,
        });

        await expectSession(
            await instance.fetch(getRequest("/_raurus/session", loginCookie)),
            { authenticated: true, canEdit: true }
        );
    });

    it("rejects cross-site admin form posts", async () => {
        const { instance } = await createTestAuth();
        const evilSetup = await instance.fetch(
            formRequest(
                "/_raurus/setup",
                {
                    token: SETUP_TOKEN,
                    name: "Owner",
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
                    name: "Owner",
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

import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vite-plus/test";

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

const createTestAuth = async (
    overrides: Partial<RaurusAuthOptions> = {}
): Promise<{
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
        ...overrides,
    });
    await instance.ensureSchema();
    return { instance, database };
};

const completeSetup = async (
    instance: RaurusAuth,
    overrides: Record<string, string> = {},
    path = "/_raurus"
): Promise<{
    response: Response;
    cookie: string | undefined;
}> => {
    const response = await instance.fetch(
        formRequest(`${path}/setup`, {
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
            savedCopy: dashboardHtml.includes("Saved placeholders"),
            defaultsCopy: dashboardHtml.includes(
                "Defaults live in code; edits are saved overrides; Publish promotes saved overrides."
            ),
            logout: dashboardHtml.includes("Log out"),
            script: dashboardHtml.includes('src="/_raurus/dashboard.js"'),
            scriptCsp: dashboard.headers
                .get("content-security-policy")
                ?.includes("script-src 'self'"),
        }).toStrictEqual({
            signedIn: true,
            home: true,
            about: true,
            heading: true,
            link: true,
            savedCopy: true,
            defaultsCopy: true,
            logout: true,
            script: true,
            scriptCsp: true,
        });

        await expectSession(
            await instance.fetch(getRequest("/_raurus/session", loginCookie)),
            { authenticated: true, canEdit: true }
        );
    });

    it("serves the dashboard focus-refresh script", async () => {
        const { instance } = await createTestAuth();
        const response = await instance.fetch(
            getRequest("/_raurus/dashboard.js")
        );
        expectStatus(response, 200);
        const script = await response.text();
        expect({
            contentType: response.headers.get("content-type"),
            cache: response.headers.get("cache-control"),
            checks: [
                script.includes('addEventListener("focus"'),
                script.includes('addEventListener("visibilitychange"'),
                script.includes("window.location.reload()"),
            ],
        }).toStrictEqual({
            contentType: "text/javascript; charset=utf-8",
            cache: "no-store",
            checks: [true, true, true],
        });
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
            name: "Owner",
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

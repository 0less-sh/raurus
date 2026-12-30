import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
    createOwnerStorageState,
    createTestPage,
    e2eFixturePath,
    editTextOnPage,
    enterEditMode,
    exitEditMode,
    getAvailablePort,
    launchTestBrowser,
    logoutOwnerFromDrawer,
    publishDrawer,
    startAppServer,
    uploadImageInDrawer,
    waitForImageLoaded,
    waitForPlaceholderText,
} from "@raurus/e2e";
import type {
    AppServer,
    Browser,
    BrowserContext,
    Page,
    StorageState,
} from "@raurus/e2e";
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from "vite-plus/test";

import { TEST_AUTH_SECRET, TEST_OWNER, TEST_SIGNING_SECRET } from "./fixtures";

const exampleRoot = path.resolve(import.meta.dirname, "..");
const ORIGINAL_HOME_TITLE = "Welcome to Raurus";

describe("tstart server-backed editing E2E", () => {
    let server: AppServer;
    let browser: Browser;
    let ownerState: StorageState;
    let tempDirectory: string;
    let context: BrowserContext;
    let page: Page;

    beforeAll(async () => {
        tempDirectory = await mkdtemp(
            path.join(tmpdir(), "raurus-tstart-e2e-")
        );
        const port = await getAvailablePort();
        server = await startAppServer({
            cwd: exampleRoot,
            command: "vp",
            args: [
                "dev",
                "--port",
                String(port),
                "--strictPort",
                "--bypass-lock",
            ],
            url: `http://localhost:${port}/`,
            env: {
                BETTER_AUTH_URL: `http://localhost:${port}`,
                BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
                RAURUS_SETUP_TOKEN: TEST_OWNER.token,
                RAURUS_SIGNING_SECRET: TEST_SIGNING_SECRET,
                RAURUS_DATABASE_PATH: path.join(tempDirectory, "raurus.sqlite"),
                RAURUS_STORAGE_DIR: path.join(tempDirectory, "uploads"),
                NODE_ENV: "development",
            },
        });
        browser = await launchTestBrowser();
        ownerState = await createOwnerStorageState(
            browser,
            server.url,
            TEST_OWNER
        );
    });

    beforeEach(async () => {
        const testPage = await createTestPage(browser, {
            baseURL: server.url,
            storageState: ownerState,
        });
        context = testPage.context;
        page = testPage.page;
    });

    afterEach(async () => {
        await context.close();
    });

    afterAll(async () => {
        await browser?.close();
        await server?.stop();
        await rm(tempDirectory, { recursive: true, force: true });
    });

    it("keeps saved Draft private until Publish and serves the published snapshot publicly", async () => {
        await page.goto("/");
        const title = page.locator('[data-raurus-id="tanstack-hero-title"]');
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(ORIGINAL_HOME_TITLE);

        await enterEditMode(page);
        await editTextOnPage(
            page,
            "tanstack-hero-title",
            "Published from the tstart E2E editor"
        );
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-hero-title",
            ORIGINAL_HOME_TITLE
        );
        expect(await title.textContent()).toBe(ORIGINAL_HOME_TITLE);
        const launcherStatus = page.locator("[data-raurus-launcher-status]");
        await launcherStatus.waitFor({ state: "visible" });
        expect(await launcherStatus.textContent()).toBe(
            "Draft saved — publish to go live"
        );

        await page.reload();
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(ORIGINAL_HOME_TITLE);

        await enterEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-hero-title",
            "Published from the tstart E2E editor"
        );
        expect(await title.textContent()).toBe(
            "Published from the tstart E2E editor"
        );
        await publishDrawer(page);
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-hero-title",
            "Published from the tstart E2E editor"
        );
        expect(await title.textContent()).toBe(
            "Published from the tstart E2E editor"
        );

        await page.reload();
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(
            "Published from the tstart E2E editor"
        );

        const anonymous = await createTestPage(browser, {
            baseURL: server.url,
        });
        try {
            await anonymous.page.goto("/");
            const publicTitle = anonymous.page.locator(
                '[data-raurus-id="tanstack-hero-title"]'
            );
            await publicTitle.waitFor({ state: "visible" });
            expect(await publicTitle.textContent()).toBe(
                "Published from the tstart E2E editor"
            );
            expect(
                await anonymous.page
                    .locator("[data-raurus-launcher] button")
                    .isVisible()
            ).toBe(false);
            await anonymous.page.goto("/_raurus");
            await anonymous.page.waitForURL(
                (url) => url.pathname === "/_raurus/login"
            );
        } finally {
            await anonymous.context.close();
        }
    });

    it("searches and saves placeholder drafts through the admin Dashboard", async () => {
        await page.goto("/pricing");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await enterEditMode(page);
        await editTextOnPage(
            page,
            "tanstack-pricing-title",
            "Initial pricing draft"
        );
        await exitEditMode(page);

        await page.goto("/_raurus/dashboard");
        await page.locator(".admin-shell").waitFor({ state: "visible" });
        const pageLink = page
            .locator('nav[aria-label="Pages"] a')
            .filter({ hasText: "/pricing" });
        await pageLink.waitFor({ state: "visible" });
        await pageLink.click();

        const search = page.getByLabel("Search placeholders by ID");
        await search.fill("pricing-title");
        await page.waitForFunction(() => {
            const params = new URLSearchParams(window.location.search);
            return params.get("q") === "pricing-title";
        });
        const editButton = page.getByRole("button", {
            name: "Edit placeholder tanstack-pricing-title",
        });
        await editButton.waitFor({ state: "visible" });
        await editButton.click();
        const textarea = page.locator("li.placeholder textarea");
        await textarea.fill("<strong>Dashboard edited pricing</strong>");
        await page.getByRole("button", { name: "Save changes" }).click();
        await editButton.waitFor({ state: "visible" });
        expect(await page.locator("li.placeholder").textContent()).toContain(
            "Dashboard edited pricing"
        );

        await page.goto("/pricing");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await enterEditMode(page);
        const pricingTitle = page.locator(
            '[data-raurus-id="tanstack-pricing-title"]'
        );
        await waitForPlaceholderText(
            page,
            "tanstack-pricing-title",
            "Dashboard edited pricing"
        );
        expect(await pricingTitle.textContent()).toBe(
            "Dashboard edited pricing"
        );
        await publishDrawer(page);
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-pricing-title",
            "Dashboard edited pricing"
        );
        expect(await pricingTitle.textContent()).toBe(
            "Dashboard edited pricing"
        );
    });

    it("uploads and publishes an image asset through local storage", async () => {
        await page.goto("/about");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await enterEditMode(page);
        await uploadImageInDrawer(page, "tanstack-about-image", {
            filePath: e2eFixturePath("cover.png"),
            alt: "Uploaded about cover",
        });
        await waitForImageLoaded(page, "tanstack-about-image");
        const image = page.locator('[data-raurus-id="tanstack-about-image"]');
        expect(await image.getAttribute("src")).toContain(
            "/_raurus/api/assets/"
        );
        expect(await image.getAttribute("alt")).toBe("Uploaded about cover");
        await publishDrawer(page);
        await exitEditMode(page);
        await page.reload();
        await waitForImageLoaded(page, "tanstack-about-image");
        expect(await image.getAttribute("src")).toContain(
            "/_raurus/api/assets/"
        );
        expect(await image.getAttribute("alt")).toBe("Uploaded about cover");

        const anonymous = await createTestPage(browser, {
            baseURL: server.url,
        });
        try {
            await anonymous.page.goto("/about");
            await waitForImageLoaded(anonymous.page, "tanstack-about-image");
            const anonymousImage = anonymous.page.locator(
                '[data-raurus-id="tanstack-about-image"]'
            );
            expect(await anonymousImage.getAttribute("src")).toContain(
                "/_raurus/api/assets/"
            );
            expect(await anonymousImage.getAttribute("alt")).toBe(
                "Uploaded about cover"
            );
        } finally {
            await anonymous.context.close();
        }
    });

    it("serves localized dynamic blog routes with separate Page drafts", async () => {
        const title = page.locator('[data-raurus-id="tanstack-blog-title"]');

        await page.goto("/blog/hello-world");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe("Article: hello-world");
        expect(
            await page.locator("[data-raurus-launcher] button").textContent()
        ).toBe("Edit page");
        expect(
            await page.locator('a[hrefLang="de"]').getAttribute("href")
        ).toBe("/de/neuigkeiten/hello-world");

        await enterEditMode(page);
        await editTextOnPage(page, "tanstack-blog-title", "English blog draft");
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-blog-title",
            "Article: hello-world"
        );
        expect(await title.textContent()).toBe("Article: hello-world");

        await page.goto("/de/neuigkeiten/hello-world");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await page.locator("html").getAttribute("lang")).toBe("de");
        expect(await title.textContent()).toBe("Beitrag: hello-world");
        expect(
            await page.locator("[data-raurus-launcher] button").textContent()
        ).toBe("Edit page");
        expect(
            await page.locator('a[hrefLang="en"]').getAttribute("href")
        ).toBe("/blog/hello-world");
        expect(
            await page
                .getByRole("link", { name: "Funktionen" })
                .getAttribute("href")
        ).toBe("/de/funktionen");

        await enterEditMode(page);
        expect(
            await page
                .locator("[data-raurus-drawer-close]")
                .getAttribute("aria-label")
        ).toBe("Exit edit mode");
        expect(
            await page.locator("[data-raurus-publish]").textContent()
        ).toContain("Publish");
        await editTextOnPage(
            page,
            "tanstack-blog-title",
            "Deutscher Blog-Entwurf"
        );
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-blog-title",
            "Beitrag: hello-world"
        );
        expect(await title.textContent()).toBe("Beitrag: hello-world");

        await page.goto("/blog/hello-world");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await enterEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-blog-title",
            "English blog draft"
        );
        await exitEditMode(page);

        await page.goto("/de/neuigkeiten/hello-world");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await enterEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-blog-title",
            "Deutscher Blog-Entwurf"
        );
        await exitEditMode(page);

        await page.getByRole("link", { name: "Funktionen" }).click();
        await page.waitForURL((url) => url.pathname === "/de/funktionen");
        await waitForPlaceholderText(
            page,
            "tanstack-features-title",
            "Alles, was Sie zum direkten Bearbeiten von Seiten brauchen"
        );
        expect(await page.locator("html").getAttribute("lang")).toBe("de");
    });

    it("keeps the app theme switcher separate from the Drawer and Dashboard theme switches", async () => {
        const readThemeState = () =>
            page.evaluate(() => ({
                appDark: document.documentElement.classList.contains("dark"),
                raurusTheme:
                    document.documentElement.getAttribute("data-raurus-theme"),
                appThemeStored: localStorage.getItem("app-theme"),
                raurusThemeStored: localStorage.getItem("raurus.theme"),
            }));

        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await readThemeState()).toStrictEqual({
            appDark: true,
            raurusTheme: "dark",
            appThemeStored: null,
            raurusThemeStored: null,
        });
        const appThemeToggle = page.locator("[data-app-theme-toggle]");
        expect(await appThemeToggle.textContent()).toBe("Site theme: Dark");

        await appThemeToggle.click();
        await page.waitForFunction(
            () => !document.documentElement.classList.contains("dark")
        );
        expect(await readThemeState()).toStrictEqual({
            appDark: false,
            raurusTheme: "dark",
            appThemeStored: "light",
            raurusThemeStored: null,
        });

        await enterEditMode(page);
        await page.locator("[data-raurus-drawer-menu-toggle]").click();
        const drawerTheme = page.locator("[data-raurus-drawer-theme-toggle]");
        expect(await drawerTheme.textContent()).toBe("Theme: Dark");

        await drawerTheme.click();
        await page.waitForFunction(
            () =>
                document.documentElement.getAttribute("data-raurus-theme") ===
                "light"
        );
        expect(await readThemeState()).toStrictEqual({
            appDark: false,
            raurusTheme: "light",
            appThemeStored: "light",
            raurusThemeStored: "light",
        });

        await page.locator("[data-raurus-drawer-menu-toggle]").click();
        expect(await drawerTheme.textContent()).toBe("Theme: Light");
        await exitEditMode(page);

        await page.reload();
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await page.waitForFunction(
            () =>
                !document.documentElement.classList.contains("dark") &&
                document.documentElement.getAttribute("data-raurus-theme") ===
                    "light"
        );
        expect(
            await page.locator("[data-app-theme-toggle]").textContent()
        ).toBe("Site theme: Light");

        await page.goto("/_raurus/dashboard");
        await page.locator(".admin-shell").waitFor({ state: "visible" });
        expect(await readThemeState()).toStrictEqual({
            appDark: false,
            raurusTheme: "light",
            appThemeStored: "light",
            raurusThemeStored: "light",
        });
        const dashboardTheme = page.locator(
            "[data-raurus-dashboard-theme-toggle]"
        );
        expect(await dashboardTheme.textContent()).toContain("Theme: Light");

        await dashboardTheme.click();
        await page.waitForFunction(
            () =>
                document.documentElement.getAttribute("data-raurus-theme") ===
                "dark"
        );
        expect(await dashboardTheme.textContent()).toContain("Theme: Dark");
        expect(await readThemeState()).toStrictEqual({
            appDark: false,
            raurusTheme: "dark",
            appThemeStored: "light",
            raurusThemeStored: "dark",
        });

        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await page.waitForFunction(
            () =>
                !document.documentElement.classList.contains("dark") &&
                document.documentElement.getAttribute("data-raurus-theme") ===
                    "dark"
        );
        await page.locator("[data-app-theme-toggle]").click();
        await page.waitForFunction(() =>
            document.documentElement.classList.contains("dark")
        );
        expect(await readThemeState()).toStrictEqual({
            appDark: true,
            raurusTheme: "dark",
            appThemeStored: "dark",
            raurusThemeStored: "dark",
        });
    });

    it("enters edit mode by double-clicking an editable element as the owner", async () => {
        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        const hero = page.locator('[data-raurus-id="tanstack-hero-title"]');
        const drawer = page.locator("[data-raurus-drawer]");

        expect(await drawer.isHidden()).toBeTruthy();
        expect(await hero.getAttribute("data-raurus-edit-mode")).toBeNull();

        await hero.dblclick();
        await drawer.waitFor({ state: "visible" });
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "hidden" });

        expect(await hero.getAttribute("data-raurus-selected")).toBeNull();
        expect(await hero.getAttribute("data-raurus-editing")).toBeNull();
        expect(
            await page
                .locator("[data-raurus-id]")
                .first()
                .getAttribute("data-raurus-edit-mode")
        ).not.toBeNull();
    });

    it("exits edit mode on Escape without ending the owner session", async () => {
        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await enterEditMode(page);
        const hero = page.locator('[data-raurus-id="tanstack-hero-title"]');
        const drawer = page.locator("[data-raurus-drawer]");
        const launcher = page.locator("[data-raurus-launcher] button");

        await hero.click();
        await hero.click();
        await page.waitForFunction(
            () =>
                document
                    .querySelector('[data-raurus-id="tanstack-hero-title"]')
                    ?.getAttribute("contenteditable") !== null
        );

        await page.keyboard.press("Escape");
        await drawer.waitFor({ state: "hidden" });
        await launcher.waitFor({ state: "visible" });

        expect(await hero.getAttribute("contenteditable")).toBeNull();
        expect(await hero.getAttribute("data-raurus-selected")).toBeNull();
        expect(await hero.getAttribute("data-raurus-editing")).toBeNull();
        expect(
            await page.evaluate(async () => {
                const response = await fetch("/_raurus/session", {
                    credentials: "same-origin",
                });

                return await response.json();
            })
        ).toStrictEqual({ authenticated: true, canEdit: true });

        await launcher.click();
        await drawer.waitFor({ state: "visible" });
    });

    it("logs out from the Drawer, rejects a wrong password, and logs back in", async () => {
        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await enterEditMode(page);
        await logoutOwnerFromDrawer(page);
        expect(new URL(page.url()).pathname).toBe("/_raurus/login");

        await page.locator('input[name="email"]').fill(TEST_OWNER.email);
        await page.locator('input[name="password"]').fill("wrong-password");
        await page.getByRole("button", { name: "Log in" }).click();
        const alert = page.getByRole("alert");
        await alert.waitFor({ state: "visible" });
        expect(await alert.textContent()).toContain(
            "Invalid email or password."
        );
        expect(new URL(page.url()).pathname).toBe("/_raurus/login");

        await page.locator('input[name="email"]').fill(TEST_OWNER.email);
        await page.locator('input[name="password"]').fill(TEST_OWNER.password);
        await page.getByRole("button", { name: "Log in" }).click();
        await page.waitForURL((url) => url.pathname === "/_raurus/dashboard");
        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
    });
});

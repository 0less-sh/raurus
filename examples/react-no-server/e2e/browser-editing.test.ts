import path from "node:path";

import {
    acceptNextDialogAndClick,
    createTestPage,
    e2eFixturePath,
    editLinkInDrawer,
    editTextInDrawer,
    enterEditMode,
    exitEditMode,
    getAvailablePort,
    launchTestBrowser,
    publishDrawer,
    startAppServer,
    uploadImageInDrawer,
    waitForImageLoaded,
    waitForPlaceholderText,
} from "@raurus/e2e";
import type { AppServer, Browser, BrowserContext, Page } from "@raurus/e2e";
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from "vite-plus/test";

const exampleRoot = path.resolve(import.meta.dirname, "..");
const ORIGINAL_TITLE = "Edit this page with React and no backend";

describe("react-no-server browser editing E2E", () => {
    let server: AppServer;
    let browser: Browser;
    let context: BrowserContext;
    let page: Page;

    beforeAll(async () => {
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
        });
        browser = await launchTestBrowser();
    });

    beforeEach(async () => {
        const testPage = await createTestPage(browser, {
            baseURL: server.url,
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
    });

    it("syncs Drawer text edits into React, publishes drafts, and remounts authored JSX after clear", async () => {
        await page.goto("/");
        const title = page.locator('[data-raurus-id="hero-title"]');
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);

        await enterEditMode(page);
        await editTextInDrawer(
            page,
            "hero-title",
            "Edited through React Drawer"
        );
        expect(await title.textContent()).toBe("Edited through React Drawer");
        await exitEditMode(page);

        expect(await title.textContent()).toBe(ORIGINAL_TITLE);
        const launcherStatus = page.locator("[data-raurus-launcher-status]");
        await launcherStatus.waitFor({ state: "visible" });
        expect(await launcherStatus.textContent()).toBe(
            "Draft saved — publish to go live"
        );

        await page.reload();
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);

        await enterEditMode(page);
        expect(await title.textContent()).toBe("Edited through React Drawer");
        await publishDrawer(page);
        await exitEditMode(page);
        expect(await title.textContent()).toBe("Edited through React Drawer");

        await page.reload();
        await title.waitFor({ state: "visible" });
        expect(await title.textContent()).toBe("Edited through React Drawer");

        const dialogMessage = await acceptNextDialogAndClick(page, async () => {
            await page
                .getByRole("button", { name: "Clear browser content" })
                .click();
        });
        expect(dialogMessage).toContain(
            "Clear all draft and published content saved in this browser"
        );
        await page.waitForFunction(
            (originalTitle) =>
                document.querySelector('[data-raurus-id="hero-title"]')
                    ?.textContent === originalTitle,
            ORIGINAL_TITLE
        );

        await page.reload();
        await title.waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);
    });

    it("persists uploaded images and link edits across reloads", async () => {
        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        const cover = page.locator('[data-raurus-id="hero-cover"]');
        const link = page.locator('[data-raurus-id="hero-link"]');

        await enterEditMode(page);
        await uploadImageInDrawer(page, "hero-cover", {
            filePath: e2eFixturePath("replacement.png"),
            alt: "React uploaded cover",
        });
        await waitForImageLoaded(page, "hero-cover");
        expect(await cover.getAttribute("src")).toMatch(/^blob:/u);
        expect(await cover.getAttribute("alt")).toBe("React uploaded cover");

        await editLinkInDrawer(page, "hero-link", {
            text: "Open the Raurus repository",
            link: "https://github.com/0less-sh/raurus",
        });
        expect(await link.textContent()).toBe("Open the Raurus repository");
        expect(await link.getAttribute("href")).toBe(
            "https://github.com/0less-sh/raurus"
        );

        await exitEditMode(page);
        expect(await cover.getAttribute("src")).toContain("data:image/svg");
        expect(await link.textContent()).toBe("Read the Raurus docs");

        await enterEditMode(page);
        await waitForImageLoaded(page, "hero-cover");
        expect(await cover.getAttribute("src")).toMatch(/^blob:/u);
        expect(await cover.getAttribute("alt")).toBe("React uploaded cover");
        expect(await link.textContent()).toBe("Open the Raurus repository");
        expect(await link.getAttribute("href")).toBe(
            "https://github.com/0less-sh/raurus"
        );

        await publishDrawer(page);
        await exitEditMode(page);
        expect(await link.textContent()).toBe("Open the Raurus repository");

        await page.reload();
        await page
            .locator('[data-raurus-id="hero-cover"]')
            .waitFor({ state: "visible" });
        await waitForImageLoaded(page, "hero-cover");
        expect(await cover.getAttribute("src")).toMatch(/^blob:/u);
        expect(await cover.getAttribute("alt")).toBe("React uploaded cover");
        expect(await link.textContent()).toBe("Open the Raurus repository");
        expect(await link.getAttribute("href")).toBe(
            "https://github.com/0less-sh/raurus"
        );
    });

    it("serves dynamic URL pages with separate Browser drafts", async () => {
        const title = page.locator('[data-raurus-id="hero-title"]');
        const pagePath = page.locator(".page-path code");

        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await pagePath.textContent()).toBe("/");
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);

        await enterEditMode(page);
        await editTextInDrawer(page, "hero-title", "Home Page draft");
        await exitEditMode(page);

        await page
            .getByRole("link", { name: "hello-world", exact: true })
            .click();
        await page.waitForURL((url) => url.pathname === "/blog/hello-world");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await pagePath.textContent()).toBe("/blog/hello-world");
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);

        await enterEditMode(page);
        await editTextInDrawer(page, "hero-title", "Hello world Page draft");
        await exitEditMode(page);

        await page.getByRole("link", { name: "Home", exact: true }).click();
        await page.waitForURL((url) => url.pathname === "/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await pagePath.textContent()).toBe("/");
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);
        await enterEditMode(page);
        await waitForPlaceholderText(page, "hero-title", "Home Page draft");
        await exitEditMode(page);

        await page
            .getByRole("link", { name: "hello-world", exact: true })
            .click();
        await page.waitForURL((url) => url.pathname === "/blog/hello-world");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await pagePath.textContent()).toBe("/blog/hello-world");
        await enterEditMode(page);
        await waitForPlaceholderText(
            page,
            "hero-title",
            "Hello world Page draft"
        );
    });

    it("switches the app theme separately from the Raurus Drawer theme", async () => {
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

        await page.locator("[data-app-theme-toggle]").click();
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
    });
});

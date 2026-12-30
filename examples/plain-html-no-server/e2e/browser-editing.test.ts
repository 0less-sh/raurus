import path from "node:path";

import {
    acceptNextDialogAndClick,
    createTestPage,
    e2eFixturePath,
    editTextOnPage,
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
const ORIGINAL_TITLE = "Edit this page without a backend";

describe("plain-html-no-server browser editing E2E", () => {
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

    it("loads authored HTML, keeps Draft private until Publish, and clears Browser content", async () => {
        await page.goto("/");
        const title = page.locator('[data-raurus-id="hero-title"]');
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(
            await page
                .locator("#page-provider")
                .getAttribute("data-browser-loading")
        ).toBeNull();
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);

        await enterEditMode(page);
        await editTextOnPage(
            page,
            "hero-title",
            "Edited in browser with plain HTML"
        );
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
        expect(await title.textContent()).toBe(
            "Edited in browser with plain HTML"
        );
        await publishDrawer(page);
        await exitEditMode(page);
        expect(await title.textContent()).toBe(
            "Edited in browser with plain HTML"
        );

        await page.reload();
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(
            "Edited in browser with plain HTML"
        );
        expect(await launcherStatus.isVisible()).toBe(false);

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
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);
    });

    it("stores uploaded images in IndexedDB Drafts, publishes them, and restores them after reload", async () => {
        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        const cover = page.locator('[data-raurus-id="hero-cover"]');

        await enterEditMode(page);
        await uploadImageInDrawer(page, "hero-cover", {
            filePath: e2eFixturePath("cover.png"),
            alt: "Uploaded browser cover",
        });
        await waitForImageLoaded(page, "hero-cover");
        expect(await cover.getAttribute("src")).toMatch(/^blob:/u);
        expect(await cover.getAttribute("alt")).toBe("Uploaded browser cover");

        await exitEditMode(page);
        expect(await cover.getAttribute("src")).toContain("data:image/svg");

        await enterEditMode(page);
        await waitForImageLoaded(page, "hero-cover");
        expect(await cover.getAttribute("src")).toMatch(/^blob:/u);
        expect(await cover.getAttribute("alt")).toBe("Uploaded browser cover");

        await publishDrawer(page);
        await exitEditMode(page);
        expect(await cover.getAttribute("src")).toMatch(/^blob:/u);

        await page.reload();
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await waitForImageLoaded(page, "hero-cover");
        expect(await cover.getAttribute("src")).toMatch(/^blob:/u);
        expect(await cover.getAttribute("alt")).toBe("Uploaded browser cover");
    });

    it("rejects unsupported uploaded image types without changing the image", async () => {
        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        await enterEditMode(page);
        await page.locator('[data-raurus-id="hero-cover"]').click();
        await page
            .locator("[data-raurus-drawer] [data-raurus-image-input]")
            .setInputFiles(e2eFixturePath("disallowed.svg"));
        const status = page.locator('[data-raurus-save-status="error"]');
        await status.waitFor({ state: "visible", timeout: 10_000 });
        expect(await status.textContent()).toContain("Unsupported image type");
        expect(
            await page
                .locator('[data-raurus-id="hero-cover"]')
                .getAttribute("src")
        ).toContain("data:image/svg");
    });

    it("serves dynamic URL pages with separate Browser drafts", async () => {
        const title = page.locator('[data-raurus-id="hero-title"]');
        const pagePath = page.locator("#page-path");

        await page.goto("/");
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await pagePath.textContent()).toBe("/");
        expect(await title.textContent()).toBe(ORIGINAL_TITLE);

        await enterEditMode(page);
        await editTextOnPage(page, "hero-title", "Home Page draft");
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
        await editTextOnPage(page, "hero-title", "Hello world Page draft");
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

        await page.locator("#app-theme-toggle").click();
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

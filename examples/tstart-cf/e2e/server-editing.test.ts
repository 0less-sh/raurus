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

describe("tstart-cf server-backed editing E2E", () => {
    let server: AppServer;
    let browser: Browser;
    let ownerState: StorageState;
    let tempDirectory: string;
    let context: BrowserContext;
    let page: Page;

    beforeAll(async () => {
        tempDirectory = await mkdtemp(
            path.join(tmpdir(), "raurus-tstart-cf-e2e-")
        );
        const port = await getAvailablePort();
        server = await startAppServer({
            cwd: exampleRoot,
            command: "cf",
            args: [
                "dev",
                "--port",
                String(port),
                "--strictPort",
                "--bypass-lock",
            ],
            url: `http://localhost:${port}/`,
            env: {
                BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
                RAURUS_SIGNING_SECRET: TEST_SIGNING_SECRET,
                RAURUS_SETUP_TOKEN: TEST_OWNER.token,
                RAURUS_E2E_STATE_DIR: tempDirectory,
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
        const title = page.locator('[data-raurus-id="tanstack-cf-hero-title"]');
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(ORIGINAL_HOME_TITLE);

        await enterEditMode(page);
        await editTextOnPage(
            page,
            "tanstack-cf-hero-title",
            "Published from the tstart-cf E2E editor"
        );
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-cf-hero-title",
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
            "tanstack-cf-hero-title",
            "Published from the tstart-cf E2E editor"
        );
        expect(await title.textContent()).toBe(
            "Published from the tstart-cf E2E editor"
        );
        await publishDrawer(page);
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-cf-hero-title",
            "Published from the tstart-cf E2E editor"
        );
        expect(await title.textContent()).toBe(
            "Published from the tstart-cf E2E editor"
        );

        await page.reload();
        await page
            .locator("[data-raurus-launcher] button")
            .waitFor({ state: "visible" });
        expect(await title.textContent()).toBe(
            "Published from the tstart-cf E2E editor"
        );

        const anonymous = await createTestPage(browser, {
            baseURL: server.url,
        });
        try {
            await anonymous.page.goto("/");
            const publicTitle = anonymous.page.locator(
                '[data-raurus-id="tanstack-cf-hero-title"]'
            );
            await publicTitle.waitFor({ state: "visible" });
            expect(await publicTitle.textContent()).toBe(
                "Published from the tstart-cf E2E editor"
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
            "tanstack-cf-pricing-title",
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
            name: "Edit placeholder tanstack-cf-pricing-title",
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
            '[data-raurus-id="tanstack-cf-pricing-title"]'
        );
        await waitForPlaceholderText(
            page,
            "tanstack-cf-pricing-title",
            "Dashboard edited pricing"
        );
        expect(await pricingTitle.textContent()).toBe(
            "Dashboard edited pricing"
        );
        await publishDrawer(page);
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-cf-pricing-title",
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
        await uploadImageInDrawer(page, "tanstack-cf-about-image", {
            filePath: e2eFixturePath("cover.png"),
            alt: "Uploaded about cover",
        });
        await waitForImageLoaded(page, "tanstack-cf-about-image");
        const image = page.locator(
            '[data-raurus-id="tanstack-cf-about-image"]'
        );
        expect(await image.getAttribute("src")).toContain(
            "/_raurus/api/assets/"
        );
        expect(await image.getAttribute("alt")).toBe("Uploaded about cover");
        await publishDrawer(page);
        await exitEditMode(page);
        await page.reload();
        await waitForImageLoaded(page, "tanstack-cf-about-image");
        expect(await image.getAttribute("src")).toContain(
            "/_raurus/api/assets/"
        );
        expect(await image.getAttribute("alt")).toBe("Uploaded about cover");

        const anonymous = await createTestPage(browser, {
            baseURL: server.url,
        });
        try {
            await anonymous.page.goto("/about");
            await waitForImageLoaded(anonymous.page, "tanstack-cf-about-image");
            const anonymousImage = anonymous.page.locator(
                '[data-raurus-id="tanstack-cf-about-image"]'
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

    it("serves localized dynamic blog routes with separate Page drafts and translated controls", async () => {
        const title = page.locator('[data-raurus-id="tanstack-cf-blog-title"]');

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
        await editTextOnPage(
            page,
            "tanstack-cf-blog-title",
            "English blog draft"
        );
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-cf-blog-title",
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
        ).toBe("Seite bearbeiten");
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
        ).toBe("Bearbeitungsmodus beenden");
        expect(
            await page.locator("[data-raurus-publish]").textContent()
        ).toContain("Veröffentlichen");
        await editTextOnPage(
            page,
            "tanstack-cf-blog-title",
            "Deutscher Blog-Entwurf"
        );
        await exitEditMode(page);
        await waitForPlaceholderText(
            page,
            "tanstack-cf-blog-title",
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
            "tanstack-cf-blog-title",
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
            "tanstack-cf-blog-title",
            "Deutscher Blog-Entwurf"
        );
        await exitEditMode(page);

        await page.getByRole("link", { name: "Funktionen" }).click();
        await page.waitForURL((url) => url.pathname === "/de/funktionen");
        await waitForPlaceholderText(
            page,
            "tanstack-cf-features-title",
            "Alles, was Sie zum direkten Bearbeiten von Seiten brauchen"
        );
        expect(await page.locator("html").getAttribute("lang")).toBe("de");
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

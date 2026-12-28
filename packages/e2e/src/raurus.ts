import type { Browser, Page } from "playwright";

import { createTestPage } from "./browser";
import type { StorageState } from "./browser";

export interface OwnerCredentials {
    token: string;
    email: string;
    password: string;
}

const DASHBOARD_PATH = "/_raurus/dashboard";
const LOGIN_PATH = "/_raurus/login";
const SETUP_PATH = "/_raurus/setup";

const waitForSaved = async (page: Page): Promise<void> => {
    await page
        .locator('[data-raurus-save-status="saved"]')
        .waitFor({ state: "visible", timeout: 15_000 });
};

const selectPlaceholder = async (page: Page, id: string): Promise<void> => {
    const target = page.locator(`[data-raurus-id="${id}"]`);
    await target.waitFor({ state: "visible" });

    if ((await target.getAttribute("data-raurus-selected")) === null) {
        await target.click();
    }

    await page
        .locator(`[data-raurus-id="${id}"][data-raurus-selected]`)
        .waitFor({ state: "visible" });
};

export const enterEditMode = async (page: Page): Promise<void> => {
    const launcher = page.locator("[data-raurus-launcher] button");
    await launcher.waitFor({ state: "visible" });
    await launcher.click();
    await page.locator("[data-raurus-drawer]").waitFor({ state: "visible" });
};

export const exitEditMode = async (page: Page): Promise<void> => {
    await page.locator("[data-raurus-drawer-close]").click();
    await page
        .locator("[data-raurus-launcher] button")
        .waitFor({ state: "visible" });
    await page.locator("[data-raurus-drawer]").waitFor({ state: "hidden" });
};

export const editTextOnPage = async (
    page: Page,
    id: string,
    text: string
): Promise<void> => {
    const target = page.locator(`[data-raurus-id="${id}"]`);
    await target.waitFor({ state: "visible" });

    if ((await target.getAttribute("data-raurus-selected")) === null) {
        await target.click();
    }

    await target.click();
    await page.waitForFunction((placeholderId) => {
        const element = document.querySelector(
            `[data-raurus-id="${placeholderId}"]`
        );

        return element?.getAttribute("contenteditable") !== null;
    }, id);
    await target.fill(text);
    await waitForSaved(page);
};

export const editTextInDrawer = async (
    page: Page,
    id: string,
    text: string
): Promise<void> => {
    await selectPlaceholder(page, id);
    const drawer = page.locator("[data-raurus-drawer]");
    const editor = drawer.locator("[data-raurus-rich-text]");
    await editor.waitFor({ state: "visible" });
    await editor.fill(text);
    await waitForSaved(page);
};

export const editLinkInDrawer = async (
    page: Page,
    id: string,
    values: { text: string; link: string }
): Promise<void> => {
    await selectPlaceholder(page, id);
    const form = page.locator('[data-raurus-drawer] [data-raurus-form="link"]');
    await form.waitFor({ state: "visible" });
    const inputs = form.locator("input");
    await inputs.nth(0).fill(values.text);
    await inputs.nth(1).fill(values.link);
    await waitForSaved(page);
};

export const uploadImageInDrawer = async (
    page: Page,
    id: string,
    options: { filePath: string; alt?: string }
): Promise<void> => {
    const target = page.locator(`[data-raurus-id="${id}"]`);
    const initialSource = await target.getAttribute("src");
    await selectPlaceholder(page, id);
    const drawer = page.locator("[data-raurus-drawer]");
    await drawer
        .locator('[data-raurus-form="image"]')
        .waitFor({ state: "visible" });
    await drawer
        .locator("[data-raurus-image-input]")
        .setInputFiles(options.filePath);

    if (options.alt !== undefined) {
        await drawer.locator("[data-raurus-image-alt]").fill(options.alt);
    }

    await page.waitForFunction(
        ({ placeholderId, previousSource }) => {
            const image = document.querySelector(
                `[data-raurus-id="${placeholderId}"]`
            );

            if (!(image instanceof HTMLImageElement)) {
                return false;
            }

            const current = image.getAttribute("src");

            return current !== null && current !== previousSource;
        },
        { placeholderId: id, previousSource: initialSource }
    );
    await drawer
        .locator("[data-raurus-image-preview]")
        .waitFor({ state: "visible", timeout: 15_000 });
    await waitForSaved(page);
};

export const waitForPlaceholderText = async (
    page: Page,
    id: string,
    expected: string
): Promise<void> => {
    await page.waitForFunction(
        ({ placeholderId, text }) =>
            document.querySelector(`[data-raurus-id="${placeholderId}"]`)
                ?.textContent === text,
        { placeholderId: id, text: expected }
    );
};

export const waitForImageLoaded = async (
    page: Page,
    id: string
): Promise<void> => {
    await page.waitForFunction((placeholderId) => {
        const image = document.querySelector(
            `[data-raurus-id="${placeholderId}"]`
        );

        return (
            image instanceof HTMLImageElement &&
            image.complete &&
            image.naturalWidth > 0
        );
    }, id);
};

export const publishDrawer = async (page: Page): Promise<void> => {
    const drawer = page.locator("[data-raurus-drawer]");
    const form = drawer.locator("[data-raurus-form]");

    if (!(await form.isVisible())) {
        const firstEditable = page.locator("[data-raurus-id]").first();
        await firstEditable.waitFor({ state: "visible" });
        await firstEditable.click();
        await form.waitFor({ state: "visible" });
    }

    const publish = page.locator("[data-raurus-publish]");
    await publish.waitFor({ state: "visible" });
    await page.waitForFunction(() => {
        const button = document.querySelector("[data-raurus-publish]");

        return button instanceof HTMLButtonElement && !button.disabled;
    });
    await publish.click();
    await page
        .locator('[data-raurus-save-status="published"]')
        .waitFor({ state: "visible", timeout: 15_000 });
};

export const handleNextDialog = async (page: Page): Promise<string> => {
    const dialog = await page.waitForEvent("dialog");
    const message = dialog.message();
    await dialog.accept();

    return message;
};

export const completeOwnerSetup = async (
    page: Page,
    credentials: OwnerCredentials
): Promise<void> => {
    await page.goto("/_raurus");
    await page.waitForURL((url) => url.pathname === SETUP_PATH);
    await page.locator('input[name="token"]').fill(credentials.token);
    await page.locator('input[name="email"]').fill(credentials.email);
    await page.locator('input[name="password"]').fill(credentials.password);
    await page.getByRole("button", { name: "Create owner account" }).click();
    await page.waitForURL((url) => url.pathname === DASHBOARD_PATH);
};

export const loginOwner = async (
    page: Page,
    credentials: Pick<OwnerCredentials, "email" | "password">
): Promise<void> => {
    await page.goto(LOGIN_PATH);
    await page.locator('input[name="email"]').fill(credentials.email);
    await page.locator('input[name="password"]').fill(credentials.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL((url) => url.pathname === DASHBOARD_PATH);
};

export const logoutOwnerFromDrawer = async (page: Page): Promise<void> => {
    await page.locator("[data-raurus-drawer-menu-toggle]").click();
    const logout = page.locator("[data-raurus-drawer-logout]");
    await logout.waitFor({ state: "visible" });
    await logout.click();
    await page
        .locator("[data-raurus-drawer-logout][data-raurus-logout-confirm]")
        .waitFor({ state: "visible" });
    await logout.click();
    await page.waitForURL((url) => url.pathname === LOGIN_PATH);
};

export const acceptNextDialogAndClick = async (
    page: Page,
    click: () => Promise<void>
): Promise<string> => {
    const dialogMessage = handleNextDialog(page);
    await click();

    return await dialogMessage;
};

export const createOwnerStorageState = async (
    browser: Browser,
    baseURL: string,
    credentials: OwnerCredentials
): Promise<StorageState> => {
    const { context, page } = await createTestPage(browser, { baseURL });

    try {
        await completeOwnerSetup(page, credentials);

        return await context.storageState();
    } finally {
        await context.close();
    }
};

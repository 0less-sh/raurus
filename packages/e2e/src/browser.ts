import { chromium } from "playwright";
import type {
    Browser,
    BrowserContext,
    BrowserContextOptions,
    Page,
} from "playwright";

export type {
    Browser,
    BrowserContext,
    BrowserContextOptions,
    Page,
} from "playwright";

export interface TestPage {
    context: BrowserContext;
    page: Page;
}

export const launchTestBrowser = async (headless = true): Promise<Browser> =>
    await chromium.launch({ headless });

export const createTestPage = async (
    browser: Browser,
    options: BrowserContextOptions = {}
): Promise<TestPage> => {
    const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
        ...options,
    });

    const page = await context.newPage();

    return { context, page };
};

export type StorageState = Awaited<ReturnType<BrowserContext["storageState"]>>;

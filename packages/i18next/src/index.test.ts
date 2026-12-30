// oxlint-disable vitest/max-expects -- adapter tests assert related path policy outcomes together.
import { createInstance } from "i18next";
import { describe, expect, it } from "vite-plus/test";

import {
    createCookieLocaleI18nextRaurusPagePaths,
    createI18nextRaurusPagePaths,
    createSharedLocaleI18nextRaurusPagePaths,
} from "./index";

const createTestI18next = async () => {
    const i18n = createInstance();

    await i18n.init({
        supportedLngs: ["en", "de"],
        fallbackLng: "en",
        lng: "de",
        resources: {
            en: { translation: {} },
            de: { translation: {} },
        },
    });

    return i18n;
};

describe(createI18nextRaurusPagePaths, () => {
    it("resolves locale-qualified Page ids and localized hrefs with path hooks", async () => {
        const i18n = await createTestI18next();

        const paths = createI18nextRaurusPagePaths({
            i18n,
            basePath: "/docs",
            localePrefix: "as-needed",
            deLocalizePath: (pathname, locale) =>
                locale === "de" && pathname === "/ueber-uns"
                    ? "/about"
                    : pathname,
            localizePath: (pathname, locale) =>
                locale === "de" && pathname === "/about"
                    ? "/ueber-uns"
                    : pathname,
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/de/ueber-uns/",
                locale: "de",
            })
        ).toBe("/de/about");
        expect(
            paths.resolvePageId({
                pathname: "/docs/about",
                locale: "en",
            })
        ).toBe("/en/about");
        expect(
            paths.resolveHref({
                pageId: "/de/about",
                locale: "de",
            })
        ).toBe("/docs/de/ueber-uns");
        expect(
            paths.resolveHref({
                pageId: "/en/about",
            })
        ).toBe("/docs/about");
        expect(
            paths.resolveHref({
                pageId: "/about",
            })
        ).toBe("/docs/de/ueber-uns");
        expect(
            paths.resolveHref({
                pageId: "/de/about",
                locale: "fr",
            })
        ).toBeNull();
    });

    it("supports always, as-needed, and never locale prefixes", async () => {
        const i18n = await createTestI18next();

        const always = createI18nextRaurusPagePaths({
            i18n,
            localePrefix: "always",
        });

        expect(
            always.resolvePageId({
                pathname: "/de/about",
                locale: "de",
            })
        ).toBe("/de/about");
        expect(
            always.resolveHref({
                pageId: "/de/about",
                locale: "en",
            })
        ).toBe("/en/about");
        expect(
            always.resolveHref({
                pageId: "/de/about",
                locale: "de",
            })
        ).toBe("/de/about");

        const asNeeded = createI18nextRaurusPagePaths({
            i18n,
            localePrefix: "as-needed",
        });

        expect(
            asNeeded.resolvePageId({
                pathname: "/about",
                locale: "en",
            })
        ).toBe("/en/about");
        expect(
            asNeeded.resolveHref({
                pageId: "/de/about",
                locale: "de",
            })
        ).toBe("/de/about");
        expect(
            asNeeded.resolveHref({
                pageId: "/en/about",
                locale: "en",
            })
        ).toBe("/about");

        const cookie = createI18nextRaurusPagePaths({
            i18n,
            localePrefix: "never",
        });

        expect(
            cookie.resolvePageId({
                pathname: "/about",
                locale: "de",
            })
        ).toBe("/de/about");
        expect(
            cookie.resolveHref({
                pageId: "/de/about",
                locale: "de",
            })
        ).toBe("/about");
    });

    it("uses explicit locales/defaultLocale overrides", async () => {
        const i18n = createInstance();

        await i18n.init({
            supportedLngs: false,
            fallbackLng: false,
            lng: "de",
            resources: {
                en: { translation: {} },
                de: { translation: {} },
            },
        });

        const paths = createI18nextRaurusPagePaths({
            i18n,
            locales: ["en", "de"],
            defaultLocale: "en",
            localePrefix: "as-needed",
        });

        expect(
            paths.resolveHref({
                pageId: "/de/pricing",
                locale: "de",
            })
        ).toBe("/de/pricing");
        expect(
            paths.resolveHref({
                pageId: "/en/pricing",
                locale: "en",
            })
        ).toBe("/pricing");
    });
});

describe("shared and cookie i18next Page paths", () => {
    it("shares locale-stripped Page ids while resolving localized hrefs", async () => {
        const i18n = await createTestI18next();

        const paths = createSharedLocaleI18nextRaurusPagePaths({
            i18n,
            localePrefix: "as-needed",
            deLocalizePath: (pathname, locale) =>
                locale === "de" && pathname === "/ueber-uns"
                    ? "/about"
                    : pathname,
            localizePath: (pathname, locale) =>
                locale === "de" && pathname === "/about"
                    ? "/ueber-uns"
                    : pathname,
        });

        expect(
            paths.resolvePageId({
                pathname: "/de/ueber-uns",
                locale: "de",
            })
        ).toBe("/about");
        expect(
            paths.resolvePageId({
                pathname: "/about",
                locale: "en",
            })
        ).toBe("/about");
        expect(
            paths.resolveHref({
                pageId: "/about",
                locale: "de",
            })
        ).toBe("/de/ueber-uns");
        expect(
            paths.resolveHref({
                pageId: "/about",
                locale: "en",
            })
        ).toBe("/about");
    });

    it("forces cookie-only locales to unlocalized URLs", async () => {
        const i18n = await createTestI18next();

        const paths = createCookieLocaleI18nextRaurusPagePaths({
            i18n,
            basePath: "/docs",
            localePrefix: "always",
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/pricing",
                locale: "en",
            })
        ).toBe("/en/pricing");
        expect(
            paths.resolvePageId({
                pathname: "/docs/pricing",
                locale: "de",
            })
        ).toBe("/de/pricing");
        expect(
            paths.resolveHref({
                pageId: "/de/pricing",
                locale: "de",
            })
        ).toBe("/docs/pricing");
    });
});

// oxlint-disable vitest/max-expects -- adapter tests assert related path policy outcomes together.
import { defineRouting } from "next-intl/routing";
import { describe, expect, it } from "vite-plus/test";

import {
    createCookieLocaleNextIntlRaurusPagePaths,
    createNextIntlRaurusPagePaths,
    createSharedLocaleNextIntlRaurusPagePaths,
} from "./index";

describe(createNextIntlRaurusPagePaths, () => {
    it("maps next-intl prefix modes to locale-qualified Page ids and hrefs", () => {
        const routing = defineRouting({
            locales: ["en", "de"],
            defaultLocale: "en",
            localePrefix: "as-needed",
        });

        const paths = createNextIntlRaurusPagePaths({
            basePath: "/docs",
            routing,
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/de/features/",
                locale: "de",
            })
        ).toBe("/de/features");
        expect(
            paths.resolvePageId({
                pathname: "/docs/features",
                locale: "en",
            })
        ).toBe("/en/features");
        expect(
            paths.resolveHref({
                pageId: "/de/features",
            })
        ).toBe("/docs/de/features");
        expect(
            paths.resolveHref({
                pageId: "/de/features",
                locale: "en",
            })
        ).toBe("/docs/features");
        expect(
            paths.resolveHref({
                pageId: "/de/features",
                locale: "fr",
            })
        ).toBeNull();

        const always = createNextIntlRaurusPagePaths({
            routing: {
                locales: ["en", "de"],
                defaultLocale: "en",
                localePrefix: "always",
            },
        });

        expect(
            always.resolvePageId({
                pathname: "/en/about",
                locale: "en",
            })
        ).toBe("/en/about");
        expect(always.resolveHref({ pageId: "/en/about", locale: "en" })).toBe(
            "/en/about"
        );
    });

    it("supports custom locale prefixes and localePrefix never", () => {
        const custom = createNextIntlRaurusPagePaths({
            routing: {
                locales: ["en", "de"],
                defaultLocale: "en",
                localePrefix: {
                    mode: "always",
                    prefixes: { de: "/deutsch", en: "/english" },
                },
            },
        });

        expect(
            custom.resolvePageId({
                pathname: "/deutsch/about",
                locale: "de",
            })
        ).toBe("/de/about");
        expect(
            custom.resolveHref({
                pageId: "/de/about",
                locale: "de",
            })
        ).toBe("/deutsch/about");
        expect(
            custom.resolveHref({
                pageId: "/de/about",
                locale: "en",
            })
        ).toBe("/english/about");

        const cookie = createCookieLocaleNextIntlRaurusPagePaths({
            routing: {
                locales: ["en", "de"],
                defaultLocale: "en",
                localePrefix: "always",
            },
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

    it("translates next-intl pathnames including dynamic and optional catch-all routes", () => {
        const routing = defineRouting({
            locales: ["en", "de"],
            defaultLocale: "en",
            localePrefix: "as-needed",
            pathnames: {
                "/about": { de: "/ueber-uns", en: "/about" },
                "/blog/[slug]": {
                    de: "/neuigkeiten/[slug]",
                    en: "/blog/[slug]",
                },
                "/docs/[[...slug]]": {
                    de: "/dokumentation/[[...slug]]",
                    en: "/docs/[[...slug]]",
                },
                "/news/[...parts]": {
                    de: "/neuigkeiten/[...parts]",
                    en: "/news/[...parts]",
                },
            },
        });

        const paths = createNextIntlRaurusPagePaths({
            basePath: "/app",
            routing,
        });

        expect(
            paths.resolvePageId({
                pathname: "/app/de/ueber-uns",
                locale: "de",
            })
        ).toBe("/de/about");
        expect(
            paths.resolvePageId({
                pathname: "/app/de/neuigkeiten/hello-world/",
                locale: "de",
            })
        ).toBe("/de/blog/hello-world");
        expect(
            paths.resolvePageId({
                pathname: "/app/blog/hello-world",
                locale: "en",
            })
        ).toBe("/en/blog/hello-world");
        expect(
            paths.resolvePageId({
                pathname: "/app/de/dokumentation/start",
                locale: "de",
            })
        ).toBe("/de/docs/start");
        expect(
            paths.resolvePageId({
                pathname: "/app/docs",
                locale: "en",
            })
        ).toBe("/en/docs");
        expect(
            paths.resolvePageId({
                pathname: "/app/de/neuigkeiten/2026/fall",
                locale: "de",
            })
        ).toBe("/de/news/2026/fall");
        expect(
            paths.resolveHref({
                pageId: "/de/about",
                locale: "de",
            })
        ).toBe("/app/de/ueber-uns");
        expect(
            paths.resolveHref({
                pageId: "/de/blog/hello-world",
            })
        ).toBe("/app/de/neuigkeiten/hello-world");
        expect(
            paths.resolveHref({
                pageId: "/en/blog/hello-world",
            })
        ).toBe("/app/blog/hello-world");
        expect(
            paths.resolveHref({
                pageId: "/de/docs/start",
                locale: "de",
            })
        ).toBe("/app/de/dokumentation/start");
        expect(
            paths.resolveHref({
                pageId: "/de/news/2026/fall",
                locale: "de",
            })
        ).toBe("/app/de/neuigkeiten/2026/fall");
    });
});

describe("shared and cookie next-intl Page paths", () => {
    it("shares locale-stripped Page ids while resolving localized hrefs", () => {
        const paths = createSharedLocaleNextIntlRaurusPagePaths({
            routing: {
                locales: ["en", "de"],
                defaultLocale: "en",
                localePrefix: "as-needed",
                pathnames: {
                    "/about": { de: "/ueber-uns", en: "/about" },
                },
            },
        });

        expect(
            paths.resolvePageId({
                pathname: "/de/ueber-uns",
                locale: "de",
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
});

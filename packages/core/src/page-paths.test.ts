// oxlint-disable vitest/max-expects -- unit tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import {
    createCookieLocaleRaurusPagePaths,
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
    normalizeBasePath,
    normalizePageId,
    stripBasePath,
    withBasePath,
} from "./page-paths";

describe(normalizePageId, () => {
    it("normalizes relative, root, and trailing-slash pathnames", () => {
        expect(normalizePageId("/")).toBe("/");
        expect(normalizePageId("")).toBe("/");
        expect(normalizePageId("///")).toBe("/");
        expect(normalizePageId("about")).toBe("/about");
        expect(normalizePageId("/about/")).toBe("/about");
        expect(normalizePageId("/docs///")).toBe("/docs");
    });

    it("decodes URI components, preserves %2F, and tolerates malformed escapes", () => {
        expect(normalizePageId("/hello%20world/")).toBe("/hello world");
        expect(normalizePageId("/caf%C3%A9")).toBe("/café");
        expect(normalizePageId("/a%2Fb")).toBe("/a%2Fb");
        expect(normalizePageId("/bad%ZZ")).toBe("/bad%ZZ");
    });

    it("preserves case, queries, and hashes for legacy callers", () => {
        expect(normalizePageId("/About/")).toBe("/About");
        expect(normalizePageId("/search?q=1#top")).toBe("/search?q=1#top");
    });
});

describe("base path helpers", () => {
    it("normalizes, strips, and adds deployment base paths on segment boundaries", () => {
        expect(normalizeBasePath(undefined)).toBe("/");
        expect(normalizeBasePath("")).toBe("/");
        expect(normalizeBasePath("/docs/")).toBe("/docs");

        expect(stripBasePath("/docs/about/", "/docs")).toBe("/about/");
        expect(stripBasePath("/docs", "/docs")).toBe("/");
        expect(stripBasePath("/docs/", "/docs")).toBe("/");
        expect(stripBasePath("/docsy/about", "/docs")).toBe("/docsy/about");
        expect(stripBasePath("/about", "/")).toBe("/about");

        expect(withBasePath("/about", "/docs")).toBe("/docs/about");
        expect(withBasePath("/", "/docs")).toBe("/docs");
        expect(withBasePath("/docs/about", "/docs")).toBe("/docs/about");
    });
});

describe(createRaurusPagePaths, () => {
    it("strips query/hash, deployment basePath, and applies path rewrites", () => {
        const paths = createRaurusPagePaths({
            basePath: "/docs",
            rewrites: {
                "/old-about/": "/about",
                "/docs/legacy": "/guide",
            },
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/about/?q=1#top",
            })
        ).toBe("/about");
        expect(
            paths.resolvePageId({
                pathname: "/docs/old-about/",
            })
        ).toBe("/about");
        expect(
            paths.resolvePageId({
                pathname: "/docs/legacy",
            })
        ).toBe("/guide");
        expect(
            paths.resolvePageId({
                pathname: "/about",
            })
        ).toBe("/about");
        expect(
            paths.resolvePageId({
                pathname: "/docs/blog/hello%20world",
            })
        ).toBe("/blog/hello world");
        expect(
            paths.resolvePageId({
                pathname: "/docs/a%2Fb",
            })
        ).toBe("/a%2Fb");
        expect(
            paths.resolveHref({
                pageId: "/about",
            })
        ).toBe("/docs/about");
        expect(
            paths.resolveHref({
                pageId: "/old-about",
            })
        ).toBe("/docs/about");
        expect(paths.resolveHref({ pageId: " " })).toBeNull();
    });
});

describe(createLocaleQualifiedRaurusPagePaths, () => {
    it("qualifies canonical Page ids by locale and resolves localized public hrefs", () => {
        const paths = createLocaleQualifiedRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            defaultLocale: "en",
            localePrefix: "as-needed",
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/de/about/",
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
            paths.resolvePageId({
                pathname: "/docs/de",
                locale: "de",
            })
        ).toBe("/de");
        expect(paths.resolveHref({ pageId: "/de/about" })).toBe(
            "/docs/de/about"
        );
        expect(paths.resolveHref({ pageId: "/en/about" })).toBe("/docs/about");
        expect(paths.resolveHref({ pageId: "/de/about", locale: "en" })).toBe(
            "/docs/about"
        );
        expect(
            paths.resolveHref({ pageId: "/de/about", locale: "fr" })
        ).toBeNull();
    });

    it("uses de-localize and localize callbacks for translated pathnames", () => {
        const paths = createLocaleQualifiedRaurusPagePaths({
            locales: ["en", "de"],
            deLocalizePath: (pathname, locale) =>
                pathname === `/${locale ?? "de"}/über-uns`
                    ? "/about"
                    : pathname,
            localizePath: (pathname, locale) =>
                pathname === "/about"
                    ? `/${locale ?? "de"}/über-uns`
                    : pathname,
        });

        expect(
            paths.resolvePageId({
                pathname: "/de/über-uns",
                locale: "de",
            })
        ).toBe("/de/about");
        expect(paths.resolveHref({ pageId: "/de/about" })).toBe("/de/über-uns");
    });
});

describe("shared and cookie locale Page paths", () => {
    it("maps every locale URL to the same Page id for shared content", () => {
        const paths = createSharedLocaleRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            defaultLocale: "en",
            localePrefix: "as-needed",
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/de/about",
                locale: "de",
            })
        ).toBe("/about");
        expect(
            paths.resolvePageId({
                pathname: "/docs/about",
                locale: "en",
            })
        ).toBe("/about");
        expect(paths.resolveHref({ pageId: "/about", locale: "de" })).toBe(
            "/docs/de/about"
        );
        expect(paths.resolveHref({ pageId: "/about", locale: "en" })).toBe(
            "/docs/about"
        );
    });

    it("isolates cookie-only locales while preserving unlocalized public URLs", () => {
        const paths = createCookieLocaleRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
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

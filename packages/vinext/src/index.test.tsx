// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { RaurusEditableText, useRaurus } from "@raurus/react";
import type { RaurusPageSnapshot, UseRaurusPageOptions } from "@raurus/react";
import { createLocaleQualifiedRaurusPagePaths } from "@raurus/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { setNavigationContext } from "vinext/shims/navigation";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { RaurusVinextProvider } from "./index";
import { buildVinextPageProviderProps } from "./provider-helpers";

const createSnapshot: (
    overrides?: Partial<RaurusPageSnapshot>
) => RaurusPageSnapshot = (overrides = {}) => ({
    pageId: "/about",
    placeholders: [
        {
            placeholder_id: "hero",
            type: "text",
            content: "Published hero",
        },
    ],
    canEdit: true,
    hasUnpublishedDraft: false,
    ...overrides,
});

const createOptions: (options?: Partial<UseRaurusPageOptions>) => {
    apiPath?: string;
    adminPath?: string;
    debounceMs?: number;
} = (overrides = {}) => ({
    apiPath: "/custom/api",
    adminPath: "/custom/admin",
    debounceMs: 25,
    ...overrides,
});

const ProviderContext = () => {
    const context = useRaurus();

    return (
        <output
            data-admin={context.getDashboardUrl()}
            data-can-edit={String(context.state.canEdit)}
            data-locale={context.state.locale ?? ""}
        >
            Page content
        </output>
    );
};

const renderAt = (
    pathname: string,
    snapshot?: RaurusPageSnapshot | null,
    options: UseRaurusPageOptions = {}
) => {
    setNavigationContext({
        pathname,
        searchParams: new URLSearchParams(),
        params: {},
    });

    return renderToStaticMarkup(
        <RaurusVinextProvider
            errorFallback={(message) => <aside>{message}</aside>}
            fallback={<p>Loading page…</p>}
            snapshot={snapshot ?? null}
            {...options}
        >
            <ProviderContext />
            <RaurusEditableText as="h1" id="hero">
                Authored hero
            </RaurusEditableText>
        </RaurusVinextProvider>
    );
};

describe(RaurusVinextProvider, () => {
    afterEach(() => {
        setNavigationContext(null);
    });

    it("seeds RaurusPageProvider with a matching normalized snapshot and forwards options", () => {
        const snapshot = createSnapshot({ pageId: "/about/" });
        const options = createOptions();
        const markup = renderAt("/about", snapshot, options);

        const providerProps = buildVinextPageProviderProps(
            options,
            "/about",
            snapshot
        );

        expect(markup).toContain("Published hero");
        expect(markup).not.toContain("Authored hero");
        expect(markup).not.toContain("Loading page…");
        expect(markup).toContain('data-admin="/custom/admin"');
        expect(markup).toContain('data-can-edit="true"');
        expect(providerProps.pageId).toBe("/about");
        expect(providerProps.initialSnapshot).toBe(snapshot);
        expect(providerProps.apiPath).toBe("/custom/api");
        expect(providerProps.adminPath).toBe("/custom/admin");
        expect(providerProps.debounceMs).toBe(25);
    });

    it("resolves custom basePath, locale, and rewrite paths on the client", () => {
        const snapshot = createSnapshot({ pageId: "/de/about" });

        const pagePaths = createLocaleQualifiedRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            rewrites: { "/ueber-uns": "/about" },
        });

        const markup = renderAt("/docs/de/ueber-uns/", snapshot, {
            locale: "de",
            pagePaths,
        });

        expect(markup).toContain("Published hero");
        expect(markup).toContain('data-locale="de"');
    });

    it("normalizes the client pathname and discards mismatched or missing snapshots", () => {
        const snapshot = createSnapshot();
        const matched = renderAt("/about/", snapshot);

        expect(matched).toContain("Published hero");
        expect(matched).not.toContain("Loading page…");

        const mismatched = renderAt("/features/", snapshot);

        expect(mismatched).toContain("Loading page…");
        expect(mismatched).not.toContain("Published hero");
        expect(
            buildVinextPageProviderProps(createOptions(), "/features", null)
                .initialSnapshot
        ).toBeUndefined();

        const missing = renderAt("/features/");

        expect(missing).toContain("Loading page…");
        expect(missing).not.toContain("Published hero");
        expect(
            buildVinextPageProviderProps(createOptions(), "/features", null)
                .initialSnapshot
        ).toBeUndefined();
    });
});

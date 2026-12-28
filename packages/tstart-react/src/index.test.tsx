// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { RaurusEditableText, useRaurus } from "@raurus/react";
import type { RaurusPageSnapshot, UseRaurusPageOptions } from "@raurus/react";
import { createSharedLocaleRaurusPagePaths } from "@raurus/shared";
import {
    createMemoryHistory,
    createRootRoute,
    createRouter,
    RouterProvider,
} from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { RaurusStartProvider } from "./index";
import {
    buildStartPageProviderProps,
    createNavigationBlockerOptions,
    registerFlushRef,
} from "./provider-helpers";
import type { FlushRef } from "./provider-helpers";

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
        >
            Page content
        </output>
    );
};

const renderAt = async (
    pathname: string,
    snapshot: RaurusPageSnapshot,
    options: UseRaurusPageOptions = {}
) => {
    const rootRoute = createRootRoute({
        component: () => (
            <RaurusStartProvider
                errorFallback={(message) => <aside>{message}</aside>}
                fallback={<p>Loading page…</p>}
                snapshot={snapshot}
                {...options}
            >
                <ProviderContext />
                <RaurusEditableText as="h1" id="hero">
                    Authored hero
                </RaurusEditableText>
            </RaurusStartProvider>
        ),
    });

    const router = createRouter({
        routeTree: rootRoute,
        history: createMemoryHistory({ initialEntries: [pathname] }),
        trailingSlash: "preserve",
    });

    await router.load();

    return renderToStaticMarkup(<RouterProvider router={router} />);
};

describe(RaurusStartProvider, () => {
    it("seeds RaurusPageProvider with a matching normalized snapshot and options", async () => {
        const snapshot = createSnapshot();
        const options = createOptions();
        const markup = await renderAt("/about", snapshot, options);

        const providerProps = buildStartPageProviderProps(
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
        expect(registerFlushRef).toBeTypeOf("function");
    });

    it("normalizes trailing slashes and discards mismatched snapshots", async () => {
        const snapshot = createSnapshot({ pageId: "/about/" });
        const matched = await renderAt("/about/", snapshot);

        expect(matched).toContain("Published hero");

        const mismatched = await renderAt("/features/", snapshot);

        expect(mismatched).toContain("Loading page…");
        expect(mismatched).not.toContain("Published hero");
        expect(
            buildStartPageProviderProps(createOptions(), "/features", null)
                .initialSnapshot
        ).toBeUndefined();
    });

    it("resolves shared-locale basePath Page ids on the client", async () => {
        const snapshot = createSnapshot({ pageId: "/about", locale: "de" });

        const pagePaths = createSharedLocaleRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            localePrefix: "always",
        });

        const markup = await renderAt("/docs/de/about/", snapshot, {
            locale: "de",
            pagePaths,
        });

        expect(markup).toContain("Published hero");
    });

    it("blocks navigation only when the registered Draft flush fails", async () => {
        const flushRef: FlushRef = { current: null };
        const blockerOptions = createNavigationBlockerOptions(flushRef);
        const { enableBeforeUnload, shouldBlockFn } = blockerOptions;

        expect(enableBeforeUnload).toBeFalsy();
        await expect(shouldBlockFn()).resolves.toBeFalsy();

        registerFlushRef(flushRef, async () => {
            await Promise.resolve();
        });

        await expect(shouldBlockFn()).resolves.toBeFalsy();

        registerFlushRef(flushRef, async () => {
            await Promise.resolve();
            throw new Error("flush failed");
        });

        await expect(shouldBlockFn()).resolves.toBeTruthy();

        registerFlushRef(flushRef, null);

        await expect(shouldBlockFn()).resolves.toBeFalsy();
    });
});

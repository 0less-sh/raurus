// oxlint-disable vitest/prefer-import-in-mock -- mock returns a narrow test facade over the real peer module.
// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import type { RaurusPageSnapshot, UseRaurusPageOptions } from "@raurus/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { RaurusVinextProvider } from "./index";

const captured = vi.hoisted(() => ({
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- mock factories must reference hoisted helpers
    normalize: (pathname: string): string => {
        let decoded = pathname;

        try {
            decoded = decodeURI(pathname);
        } catch {
            decoded = pathname;
        }

        const prefixed = decoded.startsWith("/") ? decoded : `/${decoded}`;
        const trimmed = prefixed.replace(/\/+$/u, "");

        return trimmed.length === 0 ? "/" : trimmed;
    },
    pathname: "/about",
    pageProviderProps: null as unknown,
}));

vi.mock("next/navigation", () => ({
    usePathname: () => captured.pathname,
}));

vi.mock("@raurus/react", () => ({
    normalizePathname: captured.normalize,
    RaurusPageProvider: (props: unknown) => {
        captured.pageProviderProps = props;

        return null;
    },
}));

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const getCapturedProps = (): Record<string, unknown> => {
    if (!isRecord(captured.pageProviderProps)) {
        throw new TypeError("RaurusPageProvider props were not captured.");
    }

    return captured.pageProviderProps;
};

const createSnapshot = (
    overrides: Partial<RaurusPageSnapshot> = {}
): RaurusPageSnapshot => ({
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

describe(RaurusVinextProvider, () => {
    beforeEach(() => {
        captured.pathname = "/about";
        captured.pageProviderProps = null;
    });

    it("seeds RaurusPageProvider with a matching snapshot and forwards options", () => {
        const snapshot = createSnapshot({ pageId: "/about/" });

        const options: UseRaurusPageOptions = {
            apiPath: "/custom/api",
            adminPath: "/custom/admin",
            debounceMs: 25,
        };

        renderToStaticMarkup(
            <RaurusVinextProvider
                errorFallback={(message) => <aside>{message}</aside>}
                fallback={<p>Loading page…</p>}
                snapshot={snapshot}
                {...options}
            >
                <span>Page content</span>
            </RaurusVinextProvider>
        );
        const props = getCapturedProps();

        expect(props["pageId"]).toBe("/about");
        expect(props["initialSnapshot"]).toBe(snapshot);
        expect(props["apiPath"]).toBe("/custom/api");
        expect(props["adminPath"]).toBe("/custom/admin");
        expect(props["debounceMs"]).toBe(25);
    });

    it("normalizes the client pathname and discards mismatched or missing snapshots", () => {
        captured.pathname = "/about/";
        const snapshot = createSnapshot();
        renderToStaticMarkup(
            <RaurusVinextProvider snapshot={snapshot}>
                <span>Content</span>
            </RaurusVinextProvider>
        );

        expect(getCapturedProps()["pageId"]).toBe("/about");
        expect(getCapturedProps()["initialSnapshot"]).toBe(snapshot);

        captured.pageProviderProps = null;
        captured.pathname = "/features/";
        renderToStaticMarkup(
            <RaurusVinextProvider snapshot={snapshot}>
                <span>Content</span>
            </RaurusVinextProvider>
        );

        expect(getCapturedProps()["pageId"]).toBe("/features");
        expect(getCapturedProps()["initialSnapshot"]).toBeUndefined();

        captured.pageProviderProps = null;
        renderToStaticMarkup(
            <RaurusVinextProvider>
                <span>Content</span>
            </RaurusVinextProvider>
        );

        expect(getCapturedProps()["pageId"]).toBe("/features");
        expect(getCapturedProps()["initialSnapshot"]).toBeUndefined();
    });
});

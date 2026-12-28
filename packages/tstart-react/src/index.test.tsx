// oxlint-disable vitest/prefer-import-in-mock -- mock returns a narrow test facade over the real peer module.
// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import type { RaurusPageSnapshot, UseRaurusPageOptions } from "@raurus/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { RaurusStartProvider } from "./index";

interface Captured {
    location: { pathname: string };
    blocker: unknown;
    pageProviderProps: unknown;
    normalize: (pathname: string) => string;
}

const captured = vi.hoisted((): Captured => ({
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
    location: { pathname: "/about" },
    blocker: null,
    pageProviderProps: null,
}));

vi.mock("@tanstack/react-router", () => ({
    useLocation: () => captured.location,
    useBlocker: (options: unknown) => {
        captured.blocker = options;

        return {
            status: "idle",
            current: undefined,
            next: undefined,
            action: undefined,
            proceed: undefined,
            reset: undefined,
        };
    },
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

describe(RaurusStartProvider, () => {
    beforeEach(() => {
        captured.location = { pathname: "/about" };
        captured.blocker = null;
        captured.pageProviderProps = null;
    });

    it("seeds RaurusPageProvider with a matching normalized snapshot and options", () => {
        const snapshot = createSnapshot();

        const options: UseRaurusPageOptions = {
            apiPath: "/custom/api",
            adminPath: "/custom/admin",
            debounceMs: 25,
        };

        renderToStaticMarkup(
            <RaurusStartProvider
                errorFallback={(message) => <aside>{message}</aside>}
                fallback={<p>Loading page…</p>}
                snapshot={snapshot}
                {...options}
            >
                <span>Page content</span>
            </RaurusStartProvider>
        );
        const props = getCapturedProps();

        expect(props["pageId"]).toBe("/about");
        expect(props["initialSnapshot"]).toBe(snapshot);
        expect(props["apiPath"]).toBe("/custom/api");
        expect(props["adminPath"]).toBe("/custom/admin");
        expect(props["debounceMs"]).toBe(25);
        expect(props["registerFlush"]).toBeTypeOf("function");
        expect(captured.location.pathname).toBe("/about");
    });

    it("normalizes trailing slashes and discards mismatched snapshots", () => {
        captured.location = { pathname: "/about/" };
        const snapshot = createSnapshot({ pageId: "/about/" });
        renderToStaticMarkup(
            <RaurusStartProvider snapshot={snapshot}>
                <span>Content</span>
            </RaurusStartProvider>
        );

        expect(getCapturedProps()["pageId"]).toBe("/about");
        expect(getCapturedProps()["initialSnapshot"]).toBe(snapshot);

        captured.pageProviderProps = null;
        captured.location = { pathname: "/features/" };
        renderToStaticMarkup(
            <RaurusStartProvider snapshot={snapshot}>
                <span>Content</span>
            </RaurusStartProvider>
        );

        expect(getCapturedProps()["pageId"]).toBe("/features");
        expect(getCapturedProps()["initialSnapshot"]).toBeUndefined();
    });

    it("blocks navigation only when the registered Draft flush fails", async () => {
        const snapshot = createSnapshot();
        renderToStaticMarkup(
            <RaurusStartProvider snapshot={snapshot}>
                <span>Content</span>
            </RaurusStartProvider>
        );

        if (!isRecord(captured.blocker)) {
            throw new TypeError("Blocker options were not captured.");
        }

        const { enableBeforeUnload, shouldBlockFn } = captured.blocker;

        expect(enableBeforeUnload).toBeFalsy();

        if (typeof shouldBlockFn !== "function") {
            throw new TypeError("Expected blocker shouldBlockFn.");
        }

        await expect(
            Reflect.apply(shouldBlockFn, undefined, [])
        ).resolves.toBeFalsy();

        const { registerFlush } = getCapturedProps();

        if (typeof registerFlush !== "function") {
            throw new TypeError("Expected registerFlush callback.");
        }

        Reflect.apply(registerFlush, undefined, [
            async () => {
                await Promise.resolve();
            },
        ]);

        await expect(
            Reflect.apply(shouldBlockFn, undefined, [])
        ).resolves.toBeFalsy();

        Reflect.apply(registerFlush, undefined, [
            async () => {
                await Promise.resolve();
                throw new Error("flush failed");
            },
        ]);

        await expect(
            Reflect.apply(shouldBlockFn, undefined, [])
        ).resolves.toBeTruthy();

        Reflect.apply(registerFlush, undefined, [null]);

        await expect(
            Reflect.apply(shouldBlockFn, undefined, [])
        ).resolves.toBeFalsy();
    });
});

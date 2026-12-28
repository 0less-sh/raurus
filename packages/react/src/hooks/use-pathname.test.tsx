// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { renderToString } from "react-dom/server.browser";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { normalizePathname, usePathname } from "./use-pathname";

const flush = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
};

describe(usePathname, () => {
    let root: Root | undefined;

    beforeEach(() => {
        Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
    });

    afterEach(async () => {
        const current = root;

        if (current !== undefined) {
            await act(async () => {
                current.unmount();
                await flush();
            });
            root = undefined;
        }

        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
    });

    it("normalizes pathnames with the same rules as server Page ids", () => {
        expect(normalizePathname("/")).toBe("/");
        expect(normalizePathname("")).toBe("/");
        expect(normalizePathname("///")).toBe("/");
        expect(normalizePathname("about")).toBe("/about");
        expect(normalizePathname("/about/")).toBe("/about");
        expect(normalizePathname("/docs///")).toBe("/docs");
        expect(normalizePathname("/hello%20world/")).toBe("/hello world");
        expect(normalizePathname("/bad%ZZ")).toBe("/bad%ZZ");
    });

    it("uses the server pathname snapshot during SSR and normalizes it", () => {
        // oxlint-disable-next-line unicorn/consistent-function-scoping -- inline SSR probe for the hook test
        const Probe = ({ serverPathname }: { serverPathname?: string }) => (
            <output>{usePathname(serverPathname)}</output>
        );

        expect(renderToString(<Probe />)).toContain("/");
        expect(renderToString(<Probe serverPathname="/about/" />)).toContain(
            "/about"
        );
        expect(renderToString(<Probe serverPathname="docs//" />)).toContain(
            "/docs"
        );
    });

    it("tracks pushState and replaceState pathname updates", async () => {
        window.history.replaceState(null, "", "/start/");
        let currentPath = "";

        const Probe = () => {
            currentPath = usePathname("/ignored-server-path");

            return <output>{currentPath}</output>;
        };

        const container = document.createElement("div");
        document.body.append(container);
        const current = createRoot(container);
        root = current;
        await act(async () => {
            current.render(<Probe />);
            await flush();
        });

        expect(currentPath).toBe("/start");

        await act(async () => {
            window.history.pushState(null, "", "/about/");
            await flush();
        });

        expect(currentPath).toBe("/about");

        await act(async () => {
            window.history.replaceState(null, "", "/docs///");
            await flush();
        });

        expect(currentPath).toBe("/docs");

        await act(async () => {
            window.dispatchEvent(new PopStateEvent("popstate"));
            await flush();
        });

        expect(currentPath).toBe("/docs");
    });
});

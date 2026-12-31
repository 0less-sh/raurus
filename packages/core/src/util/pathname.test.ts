import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vite-plus/test";

import { getBrowserPathname, subscribePathname } from "./pathname";

describe("browser pathname store", () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/");
    });

    afterEach(() => {
        window.history.replaceState(null, "", "/");
    });

    it("normalizes the current browser pathname", () => {
        window.history.replaceState(null, "", "/docs///");

        expect(getBrowserPathname()).toBe("/docs");
    });

    it("notifies subscribers on push, replace, pop, and hash changes", () => {
        const listener = vi.fn<() => void>();
        const unsubscribe = subscribePathname(listener);

        window.history.pushState(null, "", "/about/");
        window.history.replaceState(null, "", "/docs///");
        window.dispatchEvent(new PopStateEvent("popstate"));
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        unsubscribe();
        window.history.pushState(null, "", "/ignored");

        expect(listener).toHaveBeenCalledTimes(4);
        expect(getBrowserPathname()).toBe("/ignored");
    });
});

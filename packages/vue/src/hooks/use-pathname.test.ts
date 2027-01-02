import { afterEach, describe, expect, it } from "vite-plus/test";
import { createApp, defineComponent, h, nextTick } from "vue";

import { normalizePathname, usePathname } from "../index";

const mountPathname = (serverPathname?: string) => {
    const container = document.createElement("div");
    let pathname: ReturnType<typeof usePathname> | undefined;

    const Probe = defineComponent({
        setup() {
            pathname = usePathname(serverPathname);

            return () =>
                h("output", { "data-testid": "pathname" }, pathname?.value);
        },
    });

    const app = createApp(Probe);
    app.mount(container);

    return {
        app,
        container,
        get pathname() {
            return pathname;
        },
    };
};

describe(usePathname, () => {
    const apps: ReturnType<typeof mountPathname>[] = [];

    afterEach(() => {
        for (const item of apps.splice(0)) {
            item.app.unmount();
            item.container.remove();
        }

        window.history.replaceState({}, "", "/");
    });

    it("normalizes server and browser pathnames", () => {
        expect(normalizePathname("/blog/hello-world/")).toBe(
            "/blog/hello-world"
        );
        expect(normalizePathname("")).toBe("/");

        const server = mountPathname("/from-server/");
        apps.push(server);

        expect(server.pathname?.value).toBe("/from-server");
    });

    it("updates on pushState, replaceState, popstate, and hashchange", async () => {
        const mounted = mountPathname("/");
        apps.push(mounted);

        window.history.pushState({}, "", "/blog/hello-world");
        await nextTick();

        expect(mounted.pathname?.value).toBe("/blog/hello-world");

        window.history.replaceState({}, "", "/blog/second-post/");
        await nextTick();

        expect(mounted.pathname?.value).toBe("/blog/second-post");

        window.history.replaceState({}, "", "/blog/popstate");
        window.dispatchEvent(new PopStateEvent("popstate"));
        await nextTick();

        expect(mounted.pathname?.value).toBe("/blog/popstate");

        window.history.replaceState({}, "", "/blog/hashchange");
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        await nextTick();

        expect(mounted.pathname?.value).toBe("/blog/hashchange");
    });

    it("stops listening when the component scope is disposed", async () => {
        const mounted = mountPathname("/before-dispose");
        apps.push(mounted);

        mounted.app.unmount();

        window.history.pushState({}, "", "/after-dispose");
        await nextTick();

        expect(mounted.pathname?.value).toBe("/before-dispose");
    });
});

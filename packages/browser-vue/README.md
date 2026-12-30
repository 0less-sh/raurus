# @raurus/browser-vue

Vue 3 Browser editing composable and Provider wrapper for Raurus over `@raurus/browser` and `@raurus/vue`.

## Install

```sh
pnpm add @raurus/vue @raurus/browser-vue vue @ui-sdk/core
```

## Usage

```ts
import { useRaurusBrowser } from "@raurus/browser-vue";
import { RaurusEditableText, RaurusProvider } from "@raurus/vue";
import { defineComponent, h } from "vue";

export const Page = defineComponent({
    setup() {
        const browser = useRaurusBrowser();

        return () => {
            if (!browser.ready.value) {
                return null;
            }

            return h(
                RaurusProvider,
                {
                    key: browser.providerKey.value,
                    ...browser.providerProps.value,
                },
                () =>
                    h(
                        RaurusEditableText,
                        { as: "h1", id: "hero-title" },
                        () => "Edit this page"
                    )
            );
        };
    },
});
```

Content lives in this browser's IndexedDB. Browser editing defaults to `canEdit: true` and hides the Drawer's server-only controls; it has no Owner or Admin boundary. Use `RaurusBrowserProvider` when a Provider wrapper is enough, and `useRaurusBrowser` when you need `flush()` or `clear()`.

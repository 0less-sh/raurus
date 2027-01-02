import { normalizePageId } from "@raurus/core/page-paths";
import { getBrowserPathname, subscribePathname } from "@raurus/core/pathname";
import { onScopeDispose, shallowRef } from "vue";

export const normalizePathname = normalizePageId;

const read = getBrowserPathname;

/**
 * Reactive normalized browser pathname. An optional server pathname is used
 * for SSR/hydration before the browser store takes over.
 */
export const usePathname = (serverPathname?: string) => {
    const value = shallowRef(
        serverPathname === undefined
            ? read()
            : normalizePathname(serverPathname)
    );

    const listener = () => {
        value.value = read();
    };

    const unsubscribe = subscribePathname(listener);

    if (typeof window !== "undefined") {
        onScopeDispose(unsubscribe, true);
    }

    return value;
};

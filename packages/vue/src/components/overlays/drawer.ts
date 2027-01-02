import { raurus } from "@raurus/core";
import { usePart } from "@ui-sdk/vue/primitive";
import { defineComponent } from "vue";
import type { Attrs } from "vue";

export type RaurusDrawerProps = Attrs;

export const RaurusDrawer = defineComponent<RaurusDrawerProps>({
    name: "RaurusDrawer",
    inheritAttrs: false,
    setup(_props, { attrs }) {
        return usePart(
            raurus,
            "drawer",
            () => ({}),
            () => attrs,
            "div"
        );
    },
});

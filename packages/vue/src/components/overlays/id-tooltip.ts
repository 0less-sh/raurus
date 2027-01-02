import { raurus } from "@raurus/core";
import { usePart } from "@ui-sdk/vue/primitive";
import { defineComponent } from "vue";
import type { Attrs } from "vue";

export type RaurusIdTooltipProps = Attrs;

export const RaurusIdTooltip = defineComponent({
    name: "RaurusIdTooltip",
    inheritAttrs: false,
    setup(_props, { attrs }) {
        return usePart(
            raurus,
            "id-tooltip",
            () => ({}),
            () => attrs,
            "div"
        );
    },
});

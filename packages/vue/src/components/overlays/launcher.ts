import { raurus } from "@raurus/core";
import { usePart } from "@ui-sdk/vue/primitive";
import { defineComponent } from "vue";
import type { Attrs } from "vue";

export type RaurusLauncherProps = Attrs;

export const RaurusLauncher = defineComponent({
    name: "RaurusLauncher",
    inheritAttrs: false,
    setup(_props, { attrs }) {
        return usePart(
            raurus,
            "launcher",
            () => ({}),
            () => attrs,
            "div"
        );
    },
});

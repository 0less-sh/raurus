import { raurus } from "@raurus/core";
import { usePart } from "@ui-sdk/vue/primitive";
import { defineComponent } from "vue";

import {
    applyInitialAttributes,
    useRaurusEditableRender,
} from "./editable-shared";
import type { EditablePropsMap } from "./types";

export interface RaurusEditableImageProps {
    id?: string;
    placeholderId?: string;
    src: string;
    alt?: string;
}

export const RaurusEditableImage = defineComponent({
    name: "RaurusEditableImage",
    inheritAttrs: false,
    props: {
        id: { type: String, default: undefined },
        placeholderId: { type: String, default: undefined },
        src: { type: String, required: true },
        alt: { type: String, default: "" },
    },
    setup(props, { attrs }) {
        const binding = useRaurusEditableRender(
            {
                id: () => props.id,
                placeholderId: () => props.placeholderId,
                targetId: undefined,
                plainText: undefined,
                displayName: "RaurusEditableImage",
            },
            "img"
        );

        return usePart(
            raurus,
            "editable",
            () => binding.slotProps.value,
            () => {
                const base: EditablePropsMap = {
                    ...attrs,
                    alt: props.alt,
                    id: binding.elementId.value,
                    src: props.src,
                };

                return applyInitialAttributes(base, binding.rendered.value);
            },
            "img"
        );
    },
});

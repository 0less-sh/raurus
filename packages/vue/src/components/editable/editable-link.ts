import { applyPlaceholderAttributes, raurus } from "@raurus/core";
import { usePart } from "@ui-sdk/vue/primitive";
import { defineComponent } from "vue";

import { normalizeEditableContent } from "./children";
import {
    resolveEditableContent,
    useRaurusEditableRender,
} from "./editable-shared";
import type { EditablePropsMap } from "./types";

export interface RaurusEditableLinkProps {
    id?: string;
    placeholderId?: string;
    plainText?: boolean;
    href: string;
    children?: string;
}

export const RaurusEditableLink = defineComponent({
    name: "RaurusEditableLink",
    inheritAttrs: false,
    props: {
        id: { type: String, default: undefined },
        placeholderId: { type: String, default: undefined },
        plainText: { type: Boolean, default: undefined },
        href: { type: String, required: true },
    },
    setup(props, { attrs, slots }) {
        const binding = useRaurusEditableRender(
            {
                id: () => props.id,
                placeholderId: () => props.placeholderId,
                targetId: undefined,
                plainText: () => props.plainText,
                displayName: "RaurusEditableLink",
            },
            "a"
        );

        return usePart(
            raurus,
            "editable",
            () => binding.slotProps.value,
            () => {
                const base: EditablePropsMap = {
                    ...attrs,
                    href: props.href,
                    id: binding.elementId.value,
                };

                return applyPlaceholderAttributes(base, binding.rendered.value);
            },
            {
                tag: "a",
                children: () =>
                    resolveEditableContent(
                        binding.rendered.value,
                        normalizeEditableContent(slots["default"]?.() ?? "")
                    ),
            }
        );
    },
});

import {
    applyPlaceholderAttributes,
    EDITABLE_TEXT_TAG_ENUM,
    raurus,
} from "@raurus/core";
import type { RaurusEditableTextTag } from "@raurus/core";
import { usePart } from "@ui-sdk/vue/primitive";
import { defineComponent } from "vue";

import { normalizeEditableContent } from "./children";
import {
    resolveEditableContent,
    useRaurusEditableRender,
} from "./editable-shared";
import type { EditablePropsMap } from "./types";

export type { RaurusEditableTextTag } from "@raurus/core";

export interface RaurusEditableTextProps {
    id?: string;
    placeholderId?: string;
    plainText?: boolean;
    as?: RaurusEditableTextTag;
}

export const RaurusEditableText = defineComponent({
    name: "RaurusEditableText",
    inheritAttrs: false,
    props: {
        id: { type: String, default: undefined },
        placeholderId: { type: String, default: undefined },
        plainText: { type: Boolean, default: undefined },
        as: { type: String, default: EDITABLE_TEXT_TAG_ENUM.P },
    },
    setup(props, { attrs, slots }) {
        const binding = useRaurusEditableRender(
            {
                id: () => props.id,
                placeholderId: () => props.placeholderId,
                targetId: undefined,
                plainText: () => props.plainText,
                displayName: "RaurusEditableText",
            },
            props.as
        );

        return usePart(
            raurus,
            "editable",
            () => binding.slotProps.value,
            () => {
                const base: EditablePropsMap = {
                    ...attrs,
                    id: binding.elementId.value,
                };

                const rendered = binding.rendered.value;
                const next = applyPlaceholderAttributes(base, rendered);

                if (rendered?.html !== undefined) {
                    next["innerHTML"] = rendered.html;
                }

                return next;
            },
            {
                tag: props.as,
                children: () =>
                    resolveEditableContent(
                        binding.rendered.value,
                        normalizeEditableContent(slots["default"]?.() ?? "")
                    ),
            }
        );
    },
});

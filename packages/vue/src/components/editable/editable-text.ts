import { raurus } from "@raurus/core";
import { usePart } from "@ui-sdk/vue/primitive";
import { defineComponent } from "vue";

import { normalizeEditableContent } from "./children";
import { EDITABLE_TEXT_TAG_ENUM } from "./constants";
import {
    applyInitialAttributes,
    resolveEditableContent,
    useRaurusEditableRender,
} from "./editable-shared";
import type { EditablePropsMap } from "./types";

export type { RaurusEditableTextTag } from "./constants";

export interface RaurusEditableTextProps {
    id?: string;
    placeholderId?: string;
    plainText?: boolean;
    as?:
        | "blockquote"
        | "div"
        | "h1"
        | "h2"
        | "h3"
        | "h4"
        | "h5"
        | "h6"
        | "p"
        | "span";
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
                const next = applyInitialAttributes(base, rendered);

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

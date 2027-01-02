import {
    applyPlaceholderAttributes,
    resolvePlaceholderRender,
} from "@raurus/core";
import { defineComponent, h, isVNode } from "vue";
import type { VNode, VNodeChild } from "vue";

import { isString } from "../../type-guards";
import { normalizeEditableContent } from "./children";
import {
    RaurusEditablePart,
    authoredFromTarget,
    resolveEditableContent,
    useRaurusEditable,
} from "./editable-shared";
import type { EditablePropsMap } from "./types";

const isNativeNode = (value: VNodeChild | VNode): value is VNode =>
    isVNode(value) && typeof value.type === "string";

const findTarget = (children: VNodeChild) => {
    const items = Array.isArray(children) ? children : [children];

    return items.find((item): item is VNode => isNativeNode(item));
};

const targetPropsOf = (target: VNode) =>
    target.props === null ? {} : { ...target.props };

export interface RaurusEditableProps {
    id?: string;
    placeholderId?: string;
    plainText?: boolean;
}

export const RaurusEditable = defineComponent({
    name: "RaurusEditable",
    inheritAttrs: false,
    props: {
        id: { type: String, default: undefined },
        placeholderId: { type: String, default: undefined },
        plainText: { type: Boolean, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const initialChildren = slots["default"]?.() ?? [];
        const initialTarget = findTarget(initialChildren);

        const initialProps = initialTarget
            ? targetPropsOf(initialTarget)
            : undefined;

        const targetId = isString(initialProps?.["id"])
            ? initialProps["id"]
            : undefined;

        const binding = useRaurusEditable({
            id: () => props.id,
            placeholderId: () => props.placeholderId,
            targetId: () => targetId,
            plainText: () => props.plainText,
            displayName: "RaurusEditable",
        });

        return () => {
            const children = slots["default"]?.() ?? [];
            const items = Array.isArray(children) ? children : [children];
            const target = findTarget(children);
            const targetProps = target ? targetPropsOf(target) : {};
            const tag = target && isString(target.type) ? target.type : "div";

            const base: EditablePropsMap = {
                ...attrs,
                ...targetProps,
                id: binding.elementId.value,
            };

            const rendered =
                binding.initialData.value === undefined
                    ? undefined
                    : resolvePlaceholderRender(binding.initialData.value, tag);

            const elementProps = applyPlaceholderAttributes(base, rendered);

            if (rendered?.html !== undefined) {
                elementProps["innerHTML"] = rendered.html;
            }

            const authored = authoredFromTarget(
                target,
                normalizeEditableContent(children)
            );

            const content = resolveEditableContent(rendered, authored);

            const editable = h(RaurusEditablePart, {
                key: binding.placeholderKey.value,
                tag,
                slotProps: binding.slotProps.value,
                elementProps,
                content,
            });

            const others = items.filter((item) => item !== target);

            if (others.length === 0) {
                return editable;
            }

            return [editable, ...others];
        };
    },
});

import { isVNode } from "vue";
import type { VNode, VNodeArrayChildren, VNodeChild } from "vue";

const isString = (value: VNodeChild): value is string =>
    typeof value === "string";

const hasStringChildren = (node: VNode): node is VNode & { children: string } =>
    typeof node.children === "string";

export const normalizeEditableContent = (children: VNodeChild) => {
    if (isString(children)) {
        return children.trim();
    }

    if (!Array.isArray(children)) {
        return children;
    }

    const items: VNodeArrayChildren = [...children];

    while (items.length > 0) {
        const [first] = items;

        if (isString(first) && first.trim().length === 0) {
            items.shift();
            continue;
        }

        if (isVNode(first) && hasStringChildren(first)) {
            const trimmed = first.children.trimStart();

            if (trimmed.length === 0) {
                items.shift();
                continue;
            }

            items.splice(0, 1, { ...first, children: trimmed });
        }

        break;
    }

    while (items.length > 0) {
        const last = items.at(-1);

        if (isString(last) && last.trim().length === 0) {
            items.pop();
            continue;
        }

        if (isVNode(last) && hasStringChildren(last)) {
            const trimmed = last.children.trimEnd();

            if (trimmed.length === 0) {
                items.pop();
                continue;
            }

            items.splice(-1, 1, { ...last, children: trimmed });
        }

        break;
    }

    return items;
};

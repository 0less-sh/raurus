import type { ReactNode } from "react";

const isNodeArray = (value: ReactNode): value is ReactNode[] =>
    Array.isArray(value);

export const flattenChildren = (children: ReactNode): ReactNode[] => {
    const result: ReactNode[] = [];

    const visit = (node: ReactNode) => {
        if (isNodeArray(node)) {
            for (const child of node) {
                visit(child);
            }

            return;
        }

        result.push(node);
    };

    visit(children);

    return result;
};

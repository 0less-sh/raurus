"use client";

import { raurus } from "@raurus/core-ui";
import type { PartProps } from "@ui-sdk/react/primitive";
import { usePart } from "@ui-sdk/react/primitive";
import { Fragment } from "react";

import { useRaurusEditable, withEditableProps } from "./editable-shared";
import type { EditablePropsMap } from "./editable-shared";

export type RaurusEditableLinkProps = Omit<
    PartProps<"a">,
    "children" | "href" | "id"
> & {
    id?: string;
    placeholderId?: string;
    plainText?: boolean;
    /** Destination URL for the link Placeholder. */
    href: string;
    /** Link text to display; must be a string. */
    children?: string;
};

export const RaurusEditableLink = ({
    children,
    href,
    id,
    placeholderId,
    plainText,
    ...props
}: RaurusEditableLinkProps) => {
    const { elementId, initialData, placeholderKey, slotProps } =
        useRaurusEditable({
            id,
            placeholderId,
            plainText,
            displayName: "RaurusEditableLink",
        });

    const editableBase: EditablePropsMap = {
        ...props,
        href,
        id: elementId,
    };

    if (children !== undefined) {
        editableBase["children"] = children;
    }

    const editableProps = withEditableProps("a", editableBase, initialData);

    const editable = usePart(raurus, "editable", slotProps, editableProps, "a");

    return <Fragment key={placeholderKey}>{editable}</Fragment>;
};

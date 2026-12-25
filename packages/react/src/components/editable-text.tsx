"use client";

import { raurus } from "@raurus/core-ui";
import type { PartProps } from "@ui-sdk/react/primitive";
import { usePart } from "@ui-sdk/react/primitive";
import type { ReactNode } from "react";

import { DEFAULT_EDITABLE_TEXT_TAG } from "../constants";
import type { RaurusEditableTextTag } from "../constants";
import { useRaurusEditable, withEditableProps } from "./editable-shared";

export type { RaurusEditableTextTag } from "../constants";

export type RaurusEditableTextProps = Omit<
    PartProps<"div">,
    "children" | "id"
> & {
    id?: string;
    placeholderId?: string;
    plainText?: boolean;
    /** Render the text Placeholder as a paragraph, heading, or other text tag. */
    as?: RaurusEditableTextTag;
    /** Content should be a string or plain inline formatting tags such as span, b, or u. */
    children?: ReactNode;
};

export const RaurusEditableText = ({
    as = DEFAULT_EDITABLE_TEXT_TAG,
    children,
    id,
    placeholderId,
    plainText,
    ...props
}: RaurusEditableTextProps) => {
    const { elementId, initialData, slotProps } = useRaurusEditable({
        id,
        placeholderId,
        plainText,
        displayName: "RaurusEditableText",
    });
    const editableProps = withEditableProps(
        as,
        {
            ...props,
            id: elementId,
            children,
        },
        initialData
    );

    return usePart(raurus, "editable", slotProps, editableProps, as);
};

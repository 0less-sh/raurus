"use client";

import { raurus } from "@raurus/core-ui";
import type { PartProps } from "@ui-sdk/react/primitive";
import { usePart } from "@ui-sdk/react/primitive";
import { Fragment } from "react";

import { useRaurusEditable, withEditableProps } from "./editable-shared";

export type RaurusEditableImageProps = Omit<
    PartProps<"img">,
    "children" | "id" | "src"
> & {
    id?: string;
    placeholderId?: string;
    /** Image source URL for the image Placeholder. */
    src: string;
    /** Alternative text for the image; defaults to an empty string. */
    alt?: string;
};

export const RaurusEditableImage = ({
    alt = "",
    id,
    placeholderId,
    src,
    ...props
}: RaurusEditableImageProps) => {
    const { elementId, initialData, placeholderKey, slotProps } =
        useRaurusEditable({
            id,
            placeholderId,
            displayName: "RaurusEditableImage",
        });

    const editableProps = withEditableProps(
        "img",
        {
            ...props,
            alt,
            id: elementId,
            src,
        },
        initialData
    );

    const editable = usePart(
        raurus,
        "editable",
        slotProps,
        editableProps,
        "img"
    );

    return <Fragment key={placeholderKey}>{editable}</Fragment>;
};

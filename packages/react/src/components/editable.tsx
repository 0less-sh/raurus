"use client";

import { raurus } from "@raurus/core-ui/raurus";
import type { EditableProps } from "@raurus/core-ui/raurus";
import { mergeProps, usePart } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import { isValidElement, useId } from "react";
import type { JSX, ReactElement, ReactNode } from "react";

import { flattenChildren } from "./children";

type IntrinsicTag = keyof JSX.IntrinsicElements;

type EditableSlotProps = EditableProps & { id?: string };

type NativeElement = ReactElement<Record<string, unknown>, IntrinsicTag>;

const isNativeElement = (value: unknown): value is NativeElement =>
    isValidElement(value) && typeof value.type === "string";

export type RaurusEditableProps = Omit<PartProps<"div">, "children" | "id"> & {
    id?: string;
    placeholderId?: string;
    plainText?: boolean;
    children?: ReactNode;
};

export const RaurusEditable = ({
    children,
    id,
    placeholderId,
    plainText,
    ...props
}: RaurusEditableProps) => {
    const items = flattenChildren(children);
    let target: NativeElement | undefined;
    for (const item of items) {
        if (isNativeElement(item)) {
            target = item;
            break;
        }
    }

    const generatedId = useId();
    const targetProps = target?.props;
    const targetId =
        typeof targetProps?.["id"] === "string" ? targetProps["id"] : undefined;
    const elementId = id ?? placeholderId ?? targetId;

    const slotProps: EditableSlotProps = {
        id: elementId ?? generatedId,
    };
    if (placeholderId !== undefined) {
        slotProps.placeholderId = placeholderId;
    }
    if (plainText !== undefined) {
        slotProps.plainText = plainText;
    }

    let tag: IntrinsicTag = "div";
    let editableProps: PartProps<IntrinsicTag>;
    let others: ReactNode[] = [];

    if (target && targetProps) {
        tag = target.type;
        others = items.filter((item) => item !== target);
        editableProps = mergeProps(props, targetProps, {
            ...(elementId === undefined ? {} : { id: elementId }),
            children: targetProps["children"],
            suppressContentEditableWarning: true,
        });
    } else {
        editableProps = mergeProps(
            {
                ...props,
                ...(elementId === undefined ? {} : { id: elementId }),
                children,
            },
            { suppressContentEditableWarning: true }
        );
    }

    const editable = usePart(raurus, "editable", slotProps, editableProps, tag);

    if (others.length === 0) {
        return editable;
    }

    return (
        <>
            {editable}
            {others}
        </>
    );
};

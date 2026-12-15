"use client";

import { raurus } from "@raurus/core-ui";
import { usePart } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";

export type RaurusDrawerProps = PartProps<"div">;

export const RaurusDrawer = (props: RaurusDrawerProps) =>
    usePart(raurus, "drawer", {}, props, "div");

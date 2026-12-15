"use client";

import { raurus } from "@raurus/core-ui/raurus";
import { usePart } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";

export type RaurusIdTooltipProps = PartProps<"div">;

export const RaurusIdTooltip = (props: RaurusIdTooltipProps) =>
    usePart(raurus, "id-tooltip", {}, props, "div");

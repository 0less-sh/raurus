"use client";

import { raurus } from "@raurus/core-ui";
import { usePart } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";

export type RaurusLauncherProps = PartProps<"div">;

export const RaurusLauncher = (props: RaurusLauncherProps) =>
    usePart(raurus, "launcher", {}, props, "div");

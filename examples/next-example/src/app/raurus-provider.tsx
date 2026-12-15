"use client";

import "@raurus/core-ui";
import type { PropsWithChildren } from "react";

export const RaurusProvider = ({ children }: PropsWithChildren) => (
    <raurus-provider enable-edit>{children}</raurus-provider>
);

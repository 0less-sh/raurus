"use client";

import { useEffect } from "react";
import type { PropsWithChildren } from "react";

export const RaurusProvider = ({ children }: PropsWithChildren) => {
    useEffect(() => {
        void import("@raurus/core-ui");
    }, []);

    return <raurus-provider enable-edit>{children}</raurus-provider>;
};

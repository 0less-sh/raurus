"use client";

import { RaurusStartProvider } from "@raurus/tstart-react";
import type { RaurusPageSnapshot } from "@raurus/tstart-react";
import type { ReactNode } from "react";

import { pagePaths } from "@/i18n/page-paths";
import { translator } from "@/i18n/translator";
import { getLocale } from "@/paraglide/runtime.js";

export const ExampleRaurusStartProvider = ({
    snapshot,
    fallback,
    children,
}: {
    snapshot: RaurusPageSnapshot;
    fallback?: ReactNode;
    children?: ReactNode;
}) => (
    <RaurusStartProvider
        fallback={fallback}
        locale={getLocale()}
        pagePaths={pagePaths}
        snapshot={snapshot}
        translator={translator}
    >
        {children}
    </RaurusStartProvider>
);

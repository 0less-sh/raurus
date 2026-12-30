"use client";

import { RaurusVinextProvider } from "@raurus/vinext";
import type { RaurusPageSnapshot } from "@raurus/vinext";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";

import { pagePaths } from "@/i18n/page-paths";

export const ExampleRaurusProvider = ({
    snapshot,
    fallback,
    children,
}: {
    snapshot: RaurusPageSnapshot;
    fallback?: ReactNode;
    children?: ReactNode;
}) => {
    const locale = useLocale();

    return (
        <RaurusVinextProvider
            fallback={fallback}
            locale={locale}
            pagePaths={pagePaths}
            snapshot={snapshot}
        >
            {children}
        </RaurusVinextProvider>
    );
};

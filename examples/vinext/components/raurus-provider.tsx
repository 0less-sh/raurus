"use client";

import { createRaurusTranslator } from "@raurus/shared";
import { RaurusVinextProvider } from "@raurus/vinext";
import type { RaurusPageSnapshot } from "@raurus/vinext";
import { useLocale, useMessages } from "next-intl";
import type { ReactNode } from "react";
import { useMemo } from "react";

import { pagePaths } from "@/i18n/page-paths";

const toMessageId = (key: string) => key.replaceAll(".", "_");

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
    const messages = useMessages();
    const translator = useMemo(
        () =>
            createRaurusTranslator((key, values) => {
                const message = messages[toMessageId(key)];

                return typeof message === "string" ? message : undefined;
            }),
        [messages]
    );

    return (
        <RaurusVinextProvider
            fallback={fallback}
            locale={locale}
            pagePaths={pagePaths}
            snapshot={snapshot}
            translator={translator}
        >
            {children}
        </RaurusVinextProvider>
    );
};

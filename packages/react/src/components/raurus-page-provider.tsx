"use client";

import { createElement, Fragment } from "react";
import type { ReactNode } from "react";

import { useRaurusPage } from "../hooks/use-raurus-page";
import type { UseRaurusPageOptions } from "../hooks/use-raurus-page";
import { RaurusProvider } from "./provider";

export interface RaurusPageProviderProps extends UseRaurusPageOptions {
    children?: ReactNode;
    fallback?: ReactNode;
    errorFallback?: (message: string) => ReactNode;
}

export const RaurusPageProvider = ({
    children,
    fallback = null,
    errorFallback,
    ...options
}: RaurusPageProviderProps) => {
    const page = useRaurusPage(options);

    if (page.loading) {
        return createElement(Fragment, null, fallback);
    }

    if (page.error !== null || page.initialPlaceholders === null) {
        const message = page.error ?? "Unable to load page content.";

        if (errorFallback === undefined) {
            return <p role="alert">{message}</p>;
        }

        return createElement(Fragment, null, errorFallback(message));
    }

    return (
        <RaurusProvider
            initialPlaceholders={page.initialPlaceholders}
            canEdit={page.canEdit}
            dashboardUrl={page.adminPath}
            saveStatus={page.saveStatus}
            publishable={page.hasUnpublishedDraft && !page.isDirty}
            hasUnpublishedDraft={page.hasUnpublishedDraft}
            {...(options.locale === undefined
                ? {}
                : { locale: options.locale })}
            {...(options.translator === undefined
                ? {}
                : { translator: options.translator })}
            onEditModeChange={page.handleEditModeChange}
            onPlaceholderChange={page.handlePlaceholderChange}
            onSelectedChange={page.handleSelectedChange}
            onSave={page.handleSave}
            onPublish={page.handlePublish}
            resolveImage={page.resolveImage}
        >
            {children}
        </RaurusProvider>
    );
};

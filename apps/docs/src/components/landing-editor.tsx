"use client";

import { useRaurusBrowser } from "@raurus/browser-react";
import {
    RaurusEditableText,
    RaurusProvider,
    useRaurus,
} from "@raurus/react";
import type { ReactNode } from "react";

import "@raurus/react/style.css";

const LANDING_PAGE_ID = "/";
const LANDING_DATABASE_NAME = "raurus-docs";
const LANDING_DRAWER_HINT =
    "This landing page is a live Raurus demo. Edits autosave in this browser; Publish previews them here, while other browsers and visitors keep the authored page.";

export type LandingEditableText = typeof RaurusEditableText;

export interface LandingEditorProps {
    render: (EditableText?: LandingEditableText) => ReactNode;
}

const resetButtonClassName = (hasUnpublishedDraft: boolean) =>
    `fixed right-3 ${
        hasUnpublishedDraft ? "bottom-[5.25rem]" : "bottom-14"
    } z-50 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-fd-border bg-fd-popover/95 px-3 text-xs font-semibold text-fd-foreground shadow-lg ring-1 ring-black/5 backdrop-blur transition-colors hover:bg-fd-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fd-ring`;

interface LandingResetProps {
    enabled: boolean;
    hasUnpublishedDraft: boolean;
    onReset: () => void;
}

function LandingReset({
    enabled,
    hasUnpublishedDraft,
    onReset,
}: LandingResetProps) {
    const { editMode } = useRaurus();

    if (!enabled || editMode) {
        return null;
    }

    return (
        <button
            type="button"
            onClick={onReset}
            aria-label="Reset landing page edits"
            title="Clear the landing page edits saved in this browser"
            className={resetButtonClassName(hasUnpublishedDraft)}
        >
            Reset edits
        </button>
    );
}

/**
 * Client-only browser editing layer for the landing page. It is imported
 * lazily after hydration so the static landing content stays fast and intact.
 */
export function LandingEditor({ render }: LandingEditorProps) {
    const browser = useRaurusBrowser({
        pageId: LANDING_PAGE_ID,
        databaseName: LANDING_DATABASE_NAME,
        drawerHint: LANDING_DRAWER_HINT,
        onError: (error) => {
            console.error("[raurus/docs] Browser editing error:", error);
        },
    });

    const handleReset = () => {
        const confirmed = window.confirm(
            "Clear the landing page edits saved in this browser?"
        );

        if (!confirmed) {
            return;
        }

        void browser.clear().catch((error: unknown) => {
            console.error("[raurus/docs] Could not reset landing edits.", error);
        });
    };

    return (
        <RaurusProvider key={browser.providerKey} {...browser.providerProps}>
            {render(RaurusEditableText)}
            <LandingReset
                enabled={browser.ready}
                hasUnpublishedDraft={browser.hasUnpublishedDraft}
                onReset={handleReset}
            />
        </RaurusProvider>
    );
}

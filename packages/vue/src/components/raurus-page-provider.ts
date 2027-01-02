import { defineComponent, h } from "vue";
import type { VNodeChild } from "vue";

import { useRaurusPage } from "../hooks/use-raurus-page";
import type {
    UseRaurusPageOptions,
    UseRaurusPageResult,
} from "../hooks/use-raurus-page";
import { RaurusProvider } from "./provider";

export interface RaurusPageProviderProps {
    apiPath?: string;
    adminPath?: string;
    debounceMs?: number;
    fetcher?: UseRaurusPageOptions["fetcher"];
    pageId?: string;
    pagePaths?: UseRaurusPageOptions["pagePaths"];
    locale?: string;
    initialSnapshot?: UseRaurusPageOptions["initialSnapshot"];
    onDirtyChange?: UseRaurusPageOptions["onDirtyChange"];
    blocker?: UseRaurusPageOptions["blocker"];
    registerFlush?: UseRaurusPageOptions["registerFlush"];
    fallback?: VNodeChild;
    errorFallback?: (message: string) => VNodeChild;
}

const runtimeProps = {
    apiPath: { type: String, default: undefined },
    adminPath: { type: String, default: undefined },
    debounceMs: { type: Number, default: undefined },
    fetcher: { type: null, default: undefined },
    pageId: { type: String, default: undefined },
    pagePaths: { type: null, default: undefined },
    locale: { type: String, default: undefined },
    initialSnapshot: { type: null, default: undefined },
    onDirtyChange: { type: null, default: undefined },
    blocker: { type: null, default: undefined },
    registerFlush: { type: null, default: undefined },
    fallback: { type: null, default: undefined },
    errorFallback: { type: null, default: undefined },
} as const;

const renderPageProvider = (
    page: UseRaurusPageResult,
    props: RaurusPageProviderProps,
    slots: { default?: () => VNodeChild[] }
) => {
    if (page.state.value.loading) {
        return props.fallback ?? null;
    }

    const state = page.state.value;

    if (state.error !== null || state.initialPlaceholders === null) {
        const message = state.error ?? "Unable to load page content.";

        if (props.errorFallback === undefined) {
            return h("p", { role: "alert" }, message);
        }

        return props.errorFallback(message) ?? null;
    }

    return h(
        RaurusProvider,
        {
            initialPlaceholders: state.initialPlaceholders,
            canEdit: state.canEdit,
            dashboardUrl: page.adminPath.value,
            saveStatus: state.saveStatus,
            publishable: state.hasUnpublishedDraft && !state.isDirty,
            hasUnpublishedDraft: state.hasUnpublishedDraft,
            onEditModeChange: page.handleEditModeChange,
            onPlaceholderChange: page.handlePlaceholderChange,
            onSelectedChange: page.handleSelectedChange,
            onSave: page.handleSave,
            onPublish: page.handlePublish,
            resolveImage: page.resolveImage,
        },
        () => slots.default?.() ?? []
    );
};

export const RaurusPageProvider = defineComponent<RaurusPageProviderProps>(
    (props, { slots }) => {
        const page = useRaurusPage(props);

        return () => renderPageProvider(page, props, slots);
    },
    {
        name: "RaurusPageProvider",
        inheritAttrs: false,
        props: runtimeProps,
    }
);

import { createBrowserRaurusBinding } from "@raurus/browser";
import type {
    BrowserRaurusBindingOptions,
    BrowserRaurusBindingSnapshot,
    BrowserRaurusProviderProps,
} from "@raurus/browser";
import type { Data, SaveStatus } from "@raurus/core";
import { usePathname } from "@raurus/vue";
import { onScopeDispose, ref, shallowRef, watch } from "vue";
import type { Ref } from "vue";

export type { BrowserRaurusProviderProps } from "@raurus/browser";

export type UseRaurusBrowserOptions = BrowserRaurusBindingOptions;

export interface UseRaurusBrowserResult {
    ready: Ref<boolean>;
    placeholders: Ref<Map<string, Data> | null>;
    providerProps: Ref<BrowserRaurusProviderProps>;
    /** Bind as `key` on `RaurusProvider` so `clear()` remounts authored content. */
    providerKey: Ref<string>;
    saveStatus: Ref<SaveStatus>;
    hasUnpublishedDraft: Ref<boolean>;
    publishable: Ref<boolean>;
    flush: () => Promise<void>;
    clear: () => Promise<void>;
}

export const useRaurusBrowser = (options: UseRaurusBrowserOptions = {}) => {
    const pathname = usePathname();
    const binding = createBrowserRaurusBinding(options);
    const initial = binding.getSnapshot();

    const ready = ref(initial.ready);

    const placeholders = shallowRef<Map<string, Data> | null>(
        initial.placeholders
    );

    const providerProps = shallowRef<BrowserRaurusProviderProps>(
        initial.providerProps
    );

    const providerKey = shallowRef(initial.providerKey);
    const saveStatus = ref<SaveStatus>(initial.saveStatus);
    const hasUnpublishedDraft = ref(initial.hasUnpublishedDraft);
    const publishable = ref(initial.publishable);

    const applySnapshot = (next: BrowserRaurusBindingSnapshot) => {
        ready.value = next.ready;
        placeholders.value = next.placeholders;
        providerProps.value = next.providerProps;
        providerKey.value = next.providerKey;
        saveStatus.value = next.saveStatus;
        hasUnpublishedDraft.value = next.hasUnpublishedDraft;
        publishable.value = next.publishable;
    };

    const unsubscribe = binding.subscribe(() => {
        applySnapshot(binding.getSnapshot());
    });

    watch(
        () => [
            pathname.value,
            options.pageId,
            options.pagePaths,
            options.locale,
            options.canEdit,
            options.debounceMs,
            options.store,
            options.databaseName,
            options.indexedDB,
            options.maxAssetBytes,
            options.allowedImageTypes,
            options.hasAdminSurface,
            options.drawerHint,
        ],
        () => {
            binding.sync(pathname.value, options);
            applySnapshot(binding.getSnapshot());
        },
        { immediate: true }
    );

    onScopeDispose(() => {
        unsubscribe();
        void binding.dispose();
    });

    return {
        ready,
        placeholders,
        providerProps,
        providerKey,
        saveStatus,
        hasUnpublishedDraft,
        publishable,
        flush: async () => {
            await binding.flush();
        },
        clear: async () => {
            await binding.clear();
        },
    } satisfies UseRaurusBrowserResult;
};

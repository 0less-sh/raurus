import { SAVE_STATUS_ENUM } from "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";
import { translateRaurusMessage } from "@raurus/shared";

import { isPlaceholderInput } from "@/placeholders/data";

import { createBrowserRaurusController } from "./browser-raurus-controller";
import { DEFAULT_BROWSER_DRAWER_HINT_KEY } from "./constants";
import type {
    BrowserRaurusControllerOptions,
    BrowserRaurusProviderElement,
    ConnectBrowserRaurusOptions,
} from "./types";

interface ProviderEventDetail {
    value?: unknown;
    reason?: unknown;
}

const isString = (value: unknown): value is string => typeof value === "string";

const isBoolean = (value: unknown): value is boolean =>
    typeof value === "boolean";

const isProviderSelector = (
    provider: ConnectBrowserRaurusOptions["provider"]
): provider is string => typeof provider === "string";

const isProviderEventDetail = (value: unknown): value is ProviderEventDetail =>
    typeof value === "object" && value !== null;

const resolveProvider = (provider: ConnectBrowserRaurusOptions["provider"]) => {
    if (!isProviderSelector(provider)) {
        return provider;
    }

    const element =
        document.querySelector<BrowserRaurusProviderElement>(provider);

    if (element === null) {
        throw new Error(`No Raurus Provider matched selector "${provider}".`);
    }

    return element;
};

const buildControllerOptions = (
    options: ConnectBrowserRaurusOptions,
    callbacks: Pick<
        BrowserRaurusControllerOptions,
        "onPlaceholdersChange" | "onStateChange"
    >
) => {
    const controllerOptions: BrowserRaurusControllerOptions = {
        ...callbacks,
    };

    if (options.pageId !== undefined) {
        controllerOptions.pageId = options.pageId;
    }

    if (options.pagePaths !== undefined) {
        controllerOptions.pagePaths = options.pagePaths;
    }

    if (options.locale !== undefined) {
        controllerOptions.locale = options.locale;
    }

    if (options.debounceMs !== undefined) {
        controllerOptions.debounceMs = options.debounceMs;
    }

    if (options.store !== undefined) {
        controllerOptions.store = options.store;
    }

    if (options.databaseName !== undefined) {
        controllerOptions.databaseName = options.databaseName;
    }

    if (options.indexedDB !== undefined) {
        controllerOptions.indexedDB = options.indexedDB;
    }

    if (options.maxAssetBytes !== undefined) {
        controllerOptions.maxAssetBytes = options.maxAssetBytes;
    }

    if (options.allowedImageTypes !== undefined) {
        controllerOptions.allowedImageTypes = options.allowedImageTypes;
    }

    if (options.onError !== undefined) {
        controllerOptions.onError = options.onError;
    }

    return controllerOptions;
};

/**
 * Connects a `<raurus-provider>` to Browser editing Draft and Published content
 * persisted in IndexedDB, including image blobs resolved to object URLs.
 */
export const connectBrowserRaurus = async (
    options: ConnectBrowserRaurusOptions
) => {
    if (
        typeof window === "undefined" ||
        typeof document === "undefined" ||
        typeof customElements === "undefined"
    ) {
        throw new TypeError("connectBrowserRaurus can only run in a browser.");
    }

    if (customElements.get("raurus-provider") === undefined) {
        throw new Error(
            'Raurus Provider elements are not defined. Import "@raurus/core-ui" before calling connectBrowserRaurus.'
        );
    }

    const provider = resolveProvider(options.provider);
    await Promise.resolve();
    const { api } = provider;

    if (api === undefined) {
        throw new Error(
            "The Raurus Provider did not initialize. Make sure it is connected to the document and @raurus/core-ui is imported."
        );
    }

    const controllerOptions = buildControllerOptions(options, {
        onPlaceholdersChange: (placeholders) => {
            api.replacePlaceholders(placeholders);
        },
        onStateChange: (state) => {
            provider.saveStatus = state.saveStatus;
            provider.hasUnpublishedDraft = state.hasUnpublishedDraft;

            if (state.publishable) {
                provider.removeAttribute("publishable");
            } else {
                provider.setAttribute("publishable", "false");
            }
        },
    });

    const controller = createBrowserRaurusController(controllerOptions);

    const handlePlaceholderChange = (event: Event) => {
        if (!(event instanceof CustomEvent)) {
            return;
        }

        const detail: unknown = event.detail;

        if (
            !isProviderEventDetail(detail) ||
            !isPlaceholderInput(detail.value)
        ) {
            return;
        }

        controller.handlePlaceholderChange(
            detail.value,
            isString(detail.reason) ? detail.reason : undefined
        );
    };

    const handleEditModeChange = (event: Event) => {
        if (!(event instanceof CustomEvent)) {
            return;
        }

        const detail: unknown = event.detail;

        if (!isProviderEventDetail(detail) || !isBoolean(detail.value)) {
            return;
        }

        controller.handleEditModeChange(detail.value);
    };

    const canEdit = options.canEdit ?? true;
    const hasAdminSurface = options.hasAdminSurface ?? false;

    const drawerHint =
        options.drawerHint ??
        translateRaurusMessage(
            options.translator,
            DEFAULT_BROWSER_DRAWER_HINT_KEY
        );

    if (options.locale !== undefined) {
        provider.locale = options.locale;
    }

    if (options.translator !== undefined) {
        provider.translator = options.translator;
    }

    provider.canEdit = canEdit;

    if (hasAdminSurface) {
        provider.removeAttribute("has-admin-surface");
    } else {
        provider.setAttribute("has-admin-surface", "false");
    }

    provider.drawerHint = drawerHint;
    provider.onSave = controller.flush;
    provider.onPublish = controller.publish;
    provider.resolveImage = controller.resolveImage;
    provider.saveStatus = SAVE_STATUS_ENUM.IDLE;
    provider.addEventListener("placeholderchange", handlePlaceholderChange);
    provider.addEventListener("editmodechange", handleEditModeChange);

    await controller.initialize();

    return {
        pageId: controller.pageId,
        store: controller.store,
        flush: controller.flush,
        clear: controller.clear,
        disconnect: async () => {
            provider.removeEventListener(
                "placeholderchange",
                handlePlaceholderChange
            );
            provider.removeEventListener(
                "editmodechange",
                handleEditModeChange
            );
            await controller.dispose();
            api.replacePlaceholders(new Map<string, Data>());
            provider.canEdit = false;
            provider.onSave = undefined;
            provider.onPublish = undefined;
            provider.resolveImage = undefined;
            provider.hasUnpublishedDraft = false;
            provider.saveStatus = SAVE_STATUS_ENUM.IDLE;
            provider.locale = undefined;
            provider.translator = undefined;
            provider.drawerHint = undefined;
            provider.setAttribute("publishable", "false");
        },
    };
};

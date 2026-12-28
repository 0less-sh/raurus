import { SAVE_STATUS_ENUM } from "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";

import { DEFAULT_LOCAL_DRAWER_HINT } from "./constants";
import { createLocalRaurusController } from "./local-raurus-controller";
import type {
    LocalRaurusControllerOptions,
    LocalRaurusProviderElement,
    LocalRaurusSession,
    ConnectLocalRaurusOptions,
} from "./types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const resolveProvider = (
    provider: ConnectLocalRaurusOptions["provider"]
): LocalRaurusProviderElement => {
    if (typeof provider !== "string") {
        return provider;
    }

    const element =
        document.querySelector<LocalRaurusProviderElement>(provider);

    if (element === null) {
        throw new Error(`No Raurus Provider matched selector "${provider}".`);
    }

    return element;
};

/**
 * Connects a `<raurus-provider>` to Local editing Draft and Published content
 * persisted in IndexedDB, including image blobs resolved to object URLs.
 */
export const connectLocalRaurus = async (
    options: ConnectLocalRaurusOptions
): Promise<LocalRaurusSession> => {
    if (
        typeof window === "undefined" ||
        typeof document === "undefined" ||
        typeof customElements === "undefined"
    ) {
        throw new TypeError("connectLocalRaurus can only run in a browser.");
    }

    if (customElements.get("raurus-provider") === undefined) {
        throw new Error(
            'Raurus Provider elements are not defined. Import "@raurus/core-ui" before calling connectLocalRaurus.'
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

    const controllerOptions: LocalRaurusControllerOptions = {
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
    };

    if (options.pageId !== undefined) {
        controllerOptions.pageId = options.pageId;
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

    const controller = createLocalRaurusController(controllerOptions);

    const handlePlaceholderChange = (event: Event): void => {
        if (!(event instanceof CustomEvent)) {
            return;
        }

        const detail: unknown = event.detail;

        if (!isRecord(detail)) {
            return;
        }

        controller.handlePlaceholderChange(
            detail["value"],
            typeof detail["reason"] === "string" ? detail["reason"] : undefined
        );
    };

    const handleEditModeChange = (event: Event): void => {
        if (!(event instanceof CustomEvent)) {
            return;
        }

        const detail: unknown = event.detail;

        if (!isRecord(detail) || typeof detail["value"] !== "boolean") {
            return;
        }

        controller.handleEditModeChange(detail["value"]);
    };

    const canEdit = options.canEdit ?? true;
    const hasAdminSurface = options.hasAdminSurface ?? false;
    const drawerHint = options.drawerHint ?? DEFAULT_LOCAL_DRAWER_HINT;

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
        disconnect: async (): Promise<void> => {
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
            provider.setAttribute("publishable", "false");
        },
    };
};

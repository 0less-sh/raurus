import "@raurus/core-ui";
import "@raurus/core-ui/style.css";
import type {
    Data,
    ImageResolver,
    PublishHandler,
    RaurusApi,
    SaveHandler,
    SaveStatus,
} from "@raurus/core-ui";

import {
    AuthorizationError,
    fetchSessionCanEdit,
    loadDraftPage,
    loadPublishedPage,
    publishPage,
    savePlaceholder,
    uploadImage,
} from "./api";
import {
    errorMessage,
    isPlaceholderData,
    isRecord,
    normalizePathname,
    placeholderMapsEqual,
    SAVE_DEBOUNCE_MS,
} from "./data";

import "./style.css";

interface ProviderElement extends HTMLElement {
    api?: RaurusApi;
    onSave?: SaveHandler;
    onPublish?: PublishHandler;
    resolveImage?: ImageResolver;
    canEdit?: boolean;
    saveStatus?: SaveStatus;
    hasUnpublishedDraft?: boolean;
}

const main = async (): Promise<void> => {
    await customElements.whenDefined("raurus-provider");

    const providerElement =
        document.querySelector<ProviderElement>("#page-provider");
    if (providerElement === null) {
        throw new Error("Missing #page-provider element.");
    }
    await Promise.resolve();

    const api = providerElement.api;
    if (api === undefined) {
        throw new Error("Raurus provider did not initialize.");
    }

    const statusElement = document.querySelector<HTMLElement>("#page-status");
    const showStatus = (message: string): void => {
        if (statusElement === null) {
            return;
        }
        statusElement.textContent = message;
        statusElement.hidden = message.length === 0;
    };

    const pageId = normalizePathname(window.location.pathname);
    let canEdit = false;
    let editModeActive = false;
    let selectedId: string | null = null;
    let published = new Map<string, Data>();
    let draft = new Map<string, Data>();
    let pending = new Map<string, Data>();
    let dirty = false;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let saveChain: Promise<unknown> = Promise.resolve();
    let editLoadToken = 0;
    let viewLoadToken = 0;

    const setPublishable = (value: boolean): void => {
        if (value) {
            providerElement.removeAttribute("publishable");
            return;
        }
        providerElement.setAttribute("publishable", "false");
    };

    const updateFlags = (): void => {
        const hasUnpublishedDraft = !placeholderMapsEqual(draft, published);
        providerElement.hasUnpublishedDraft = hasUnpublishedDraft;
        setPublishable(hasUnpublishedDraft && !dirty);
    };

    const setCanEdit = (value: boolean): void => {
        if (canEdit === value) {
            return;
        }
        canEdit = value;
        providerElement.canEdit = value;
        if (value) {
            return;
        }
        editLoadToken += 1;
        editModeActive = false;
        pending.clear();
        dirty = false;
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }
        providerElement.saveStatus = "idle";
        api.replacePlaceholders(new Map(published));
        updateFlags();
    };

    const flushSave = (): Promise<void> => {
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }
        const run = async (): Promise<void> => {
            if (pending.size === 0) {
                return;
            }
            providerElement.saveStatus = "saving";
            updateFlags();
            try {
                while (pending.size > 0) {
                    const head = pending.entries().next().value;
                    if (head === undefined) {
                        break;
                    }
                    const [placeholderId, data] = head;
                    await savePlaceholder(pageId, data);
                    if (pending.get(placeholderId) === data) {
                        pending.delete(placeholderId);
                    }
                    draft.set(placeholderId, data);
                }
                dirty = false;
                providerElement.saveStatus = "saved";
                showStatus("");
                updateFlags();
            } catch (error: unknown) {
                dirty = true;
                providerElement.saveStatus = "error";
                if (error instanceof AuthorizationError) {
                    showStatus(error.message);
                    setCanEdit(false);
                } else {
                    showStatus(errorMessage(error, "Save failed. Try again."));
                }
                updateFlags();
                throw error;
            }
        };
        const task = saveChain.catch(() => false).then(run);
        saveChain = task.catch(() => false);
        return task;
    };

    const scheduleSave = (): void => {
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
        }
        saveTimer = setTimeout(() => {
            saveTimer = undefined;
            void flushSave().catch(() => false);
        }, SAVE_DEBOUNCE_MS);
    };

    const refreshSession = async (): Promise<void> => {
        try {
            const nextCanEdit = await fetchSessionCanEdit();
            setCanEdit(nextCanEdit);
        } catch {
            // Transient network failures keep the current capability; focus retries later.
        }
    };
    let sessionCheck: Promise<void> | null = null;
    const requestSessionCheck = (): void => {
        if (sessionCheck !== null) {
            return;
        }
        const task = refreshSession().finally(() => {
            if (sessionCheck === task) {
                sessionCheck = null;
            }
        });
        sessionCheck = task;
    };

    const loadDraftForEditing = async (token: number): Promise<void> => {
        try {
            const loadedDraft = await loadDraftPage(pageId);
            if (token !== editLoadToken || !editModeActive) {
                return;
            }
            draft = loadedDraft;
            api.replacePlaceholders(new Map(draft));
            providerElement.saveStatus = "idle";
            updateFlags();
        } catch (error: unknown) {
            if (token !== editLoadToken) {
                return;
            }
            providerElement.saveStatus = "error";
            showStatus(errorMessage(error, "Unable to load draft content."));
            updateFlags();
        }
    };

    const restorePublishedView = async (token: number): Promise<void> => {
        try {
            if (pending.size > 0) {
                await flushSave();
            }
        } catch (error: unknown) {
            if (token !== viewLoadToken || editModeActive) {
                return;
            }
            pending.clear();
            dirty = false;
            api.replacePlaceholders(new Map(published));
            providerElement.saveStatus = "error";
            showStatus(errorMessage(error, "Unable to save draft changes."));
            updateFlags();
            return;
        }
        try {
            const loadedPublished = await loadPublishedPage(pageId);
            if (token !== viewLoadToken || editModeActive) {
                return;
            }
            published = loadedPublished;
            api.replacePlaceholders(new Map(published));
            providerElement.saveStatus = "idle";
            showStatus("");
            updateFlags();
        } catch (error: unknown) {
            if (token !== viewLoadToken || editModeActive) {
                return;
            }
            api.replacePlaceholders(new Map(published));
            providerElement.saveStatus = "error";
            showStatus(
                errorMessage(error, "Unable to reload published content.")
            );
            updateFlags();
        }
    };

    providerElement.onSave = async () => {
        await flushSave();
    };

    providerElement.onPublish = async () => {
        await flushSave();
        providerElement.saveStatus = "saving";
        try {
            const result = await publishPage(pageId);
            if (result.published) {
                published = new Map(result.placeholders);
                draft = new Map(result.placeholders);
                dirty = false;
                api.replacePlaceholders(new Map(draft));
                providerElement.saveStatus = "published";
            } else {
                published = new Map(result.placeholders);
                providerElement.saveStatus = "idle";
            }
            showStatus("");
            updateFlags();
            return result.published;
        } catch (error: unknown) {
            providerElement.saveStatus = "error";
            if (error instanceof AuthorizationError) {
                showStatus(error.message);
                setCanEdit(false);
            } else {
                showStatus(errorMessage(error, "Publish failed. Try again."));
            }
            updateFlags();
            throw error;
        }
    };

    providerElement.resolveImage = async (file) => {
        try {
            return await uploadImage({
                file,
                pageId,
                placeholderId: selectedId,
            });
        } catch (error: unknown) {
            if (error instanceof AuthorizationError) {
                showStatus(error.message);
                setCanEdit(false);
            }
            throw error;
        }
    };

    providerElement.addEventListener("placeholderchange", (event) => {
        if (!(event instanceof CustomEvent) || !isRecord(event.detail)) {
            return;
        }
        if (event.detail["reason"] === "capture") {
            return;
        }
        const data: unknown = event.detail["value"];
        if (!isPlaceholderData(data) || data.placeholder_id.length === 0) {
            return;
        }
        pending.set(data.placeholder_id, data);
        dirty = true;
        providerElement.saveStatus = "saving";
        updateFlags();
        scheduleSave();
    });

    providerElement.addEventListener("editmodechange", (event) => {
        if (!(event instanceof CustomEvent) || !isRecord(event.detail)) {
            return;
        }
        const editMode = event.detail["value"];
        if (typeof editMode !== "boolean") {
            return;
        }
        editLoadToken += 1;
        viewLoadToken += 1;
        editModeActive = editMode;
        if (editMode) {
            void loadDraftForEditing(editLoadToken);
            return;
        }
        void restorePublishedView(viewLoadToken);
    });

    providerElement.addEventListener("selectedchange", (event) => {
        if (!(event instanceof CustomEvent) || !isRecord(event.detail)) {
            return;
        }
        const selected: unknown = event.detail["value"];
        if (!Array.isArray(selected)) {
            return;
        }
        const first: unknown = selected[0];
        selectedId = typeof first === "string" ? first : null;
    });

    window.addEventListener("beforeunload", (event) => {
        if (dirty || pending.size > 0) {
            event.preventDefault();
        }
    });
    window.addEventListener("focus", requestSessionCheck);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
            requestSessionCheck();
        }
    });

    try {
        const [loadedPublished, canEditValue] = await Promise.all([
            loadPublishedPage(pageId),
            fetchSessionCanEdit().catch(() => false),
        ]);
        published = loadedPublished;
        draft = new Map(loadedPublished);
        if (canEditValue) {
            try {
                draft = await loadDraftPage(pageId);
            } catch {
                draft = new Map(loadedPublished);
            }
        }
        if (published.size > 0) {
            api.replacePlaceholders(new Map(published));
        }
        updateFlags();
        setCanEdit(canEditValue);
    } catch (error: unknown) {
        showStatus(errorMessage(error, "Unable to load page content."));
        setCanEdit(false);
    }
};

void main().catch((error: unknown) => {
    console.error(error);
    const statusElement = document.querySelector<HTMLElement>("#page-status");
    if (statusElement !== null) {
        statusElement.textContent =
            error instanceof Error && error.message.length > 0
                ? error.message
                : "Unable to start the Raurus example.";
        statusElement.hidden = false;
    }
});

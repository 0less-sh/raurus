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

import "./style.css";

const STORAGE_PREFIX = "raurus.plain-html-no-server.v1:";
const SAVE_DEBOUNCE_MS = 400;
const MAX_LOCAL_IMAGE_BYTES = 1_000_000;

interface ProviderElement extends HTMLElement {
    api?: RaurusApi;
    onSave?: SaveHandler;
    onPublish?: PublishHandler;
    resolveImage?: ImageResolver;
    canEdit?: boolean;
    saveStatus?: SaveStatus;
    hasUnpublishedDraft?: boolean;
}

interface StoredContent {
    version: 1;
    draft: Data[];
    published: Data[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const isPlaceholderData = (value: unknown): value is Data => {
    if (!isRecord(value) || typeof value["placeholder_id"] !== "string") {
        return false;
    }
    if (value["type"] === "text") {
        return typeof value["content"] === "string";
    }
    if (value["type"] === "image") {
        return (
            typeof value["url"] === "string" && typeof value["alt"] === "string"
        );
    }
    if (value["type"] === "link") {
        return (
            typeof value["text"] === "string" &&
            typeof value["link"] === "string"
        );
    }
    return false;
};

const parseStoredPlaceholders = (value: unknown): Data[] | null => {
    if (!Array.isArray(value)) {
        return null;
    }
    const placeholders: Data[] = [];
    for (const item of value) {
        if (!isPlaceholderData(item)) {
            return null;
        }
        placeholders.push(item);
    }
    return placeholders;
};

const emptyStoredContent = (): StoredContent => ({
    version: 1,
    draft: [],
    published: [],
});

const readStoredContent = (key: string): StoredContent => {
    let raw: string | null = null;
    try {
        raw = localStorage.getItem(key);
    } catch {
        return emptyStoredContent();
    }
    if (raw === null) {
        return emptyStoredContent();
    }
    try {
        const parsed: unknown = JSON.parse(raw);
        if (
            !isRecord(parsed) ||
            parsed["version"] !== 1 ||
            !("draft" in parsed) ||
            !("published" in parsed)
        ) {
            return emptyStoredContent();
        }
        const draft = parseStoredPlaceholders(parsed["draft"]);
        const published = parseStoredPlaceholders(parsed["published"]);
        if (draft === null || published === null) {
            return emptyStoredContent();
        }
        return { version: 1, draft, published };
    } catch {
        return emptyStoredContent();
    }
};

const samePlaceholderData = (left: Data, right: Data): boolean => {
    if (
        left.placeholder_id !== right.placeholder_id ||
        left.type !== right.type
    ) {
        return false;
    }
    if (left.type === "text" && right.type === "text") {
        return left.content === right.content;
    }
    if (left.type === "image" && right.type === "image") {
        return left.url === right.url && left.alt === right.alt;
    }
    if (left.type === "link" && right.type === "link") {
        return left.link === right.link && left.text === right.text;
    }
    return false;
};

const placeholderMapsEqual = (
    left: ReadonlyMap<string, Data>,
    right: ReadonlyMap<string, Data>
): boolean => {
    if (left.size !== right.size) {
        return false;
    }
    for (const [id, data] of left) {
        const other = right.get(id);
        if (other === undefined || !samePlaceholderData(data, other)) {
            return false;
        }
    }
    return true;
};

const toPlaceholderMap = (placeholders: readonly Data[]): Map<string, Data> =>
    new Map(
        placeholders.map((placeholder) => [
            placeholder.placeholder_id,
            placeholder,
        ])
    );

const readFileAsDataUrl = async (file: File): Promise<string> => {
    if (file.size > MAX_LOCAL_IMAGE_BYTES) {
        throw new Error(
            "This example stores images in localStorage and accepts files up to 1 MB."
        );
    }
    return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener("load", () => {
            if (typeof reader.result === "string") {
                resolve(reader.result);
                return;
            }
            reject(new Error("Unable to read image file as a data URL."));
        });
        reader.addEventListener("error", () => {
            reject(reader.error ?? new Error("Unable to read image file."));
        });
        reader.readAsDataURL(file);
    });
};

const normalizePageId = (pathname: string): string => {
    let decoded = pathname;
    try {
        decoded = decodeURI(pathname);
    } catch {
        decoded = pathname;
    }
    const prefixed = decoded.startsWith("/") ? decoded : `/${decoded}`;
    const trimmed = prefixed.replace(/\/+$/u, "");
    return trimmed.length === 0 ? "/" : trimmed;
};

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

    const statusElement = document.querySelector<HTMLElement>("#local-status");
    const resetButton = document.querySelector<HTMLButtonElement>(
        "#reset-local-content"
    );

    const showNotice = (message: string): void => {
        if (statusElement === null) {
            return;
        }
        statusElement.textContent = message;
        statusElement.hidden = message.length === 0;
    };

    const pageId = normalizePageId(window.location.pathname);
    const storageKey = `${STORAGE_PREFIX}${pageId}`;
    const stored = readStoredContent(storageKey);
    const draft = toPlaceholderMap(stored.draft);
    let published = toPlaceholderMap(stored.published);
    let dirty = false;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let saveChain: Promise<unknown> = Promise.resolve();

    const persist = (
        publishedContent: ReadonlyMap<string, Data> = published
    ): void => {
        const content: StoredContent = {
            version: 1,
            draft: [...draft.values()],
            published: [...publishedContent.values()],
        };
        localStorage.setItem(storageKey, JSON.stringify(content));
    };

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

    const flushSave = (): Promise<void> => {
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }
        const task = saveChain
            .catch(() => false)
            .then(() => {
                if (!dirty) {
                    return;
                }
                providerElement.saveStatus = "saving";
                try {
                    persist();
                } catch (error: unknown) {
                    providerElement.saveStatus = "error";
                    updateFlags();
                    showNotice(
                        error instanceof Error && error.message.length > 0
                            ? `Could not save local content: ${error.message}`
                            : "Could not save local content. Browser storage may be full or unavailable."
                    );
                    throw error;
                }
                dirty = false;
                providerElement.saveStatus = "saved";
                showNotice("");
                updateFlags();
            });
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

    providerElement.onSave = async () => {
        await flushSave();
    };

    providerElement.onPublish = async () => {
        await flushSave();
        if (placeholderMapsEqual(draft, published)) {
            providerElement.saveStatus = "idle";
            return false;
        }
        const nextPublished = new Map(draft);
        try {
            persist(nextPublished);
        } catch (error: unknown) {
            providerElement.saveStatus = "error";
            updateFlags();
            showNotice(
                error instanceof Error && error.message.length > 0
                    ? `Could not save local content: ${error.message}`
                    : "Could not save local content. Browser storage may be full or unavailable."
            );
            throw error;
        }
        published = nextPublished;
        providerElement.saveStatus = "published";
        showNotice("");
        updateFlags();
        return true;
    };

    providerElement.resolveImage = readFileAsDataUrl;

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
        draft.set(data.placeholder_id, data);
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
        if (editMode) {
            api.replacePlaceholders(new Map(draft));
            providerElement.saveStatus = "idle";
        } else {
            api.replacePlaceholders(new Map(published));
            providerElement.saveStatus = "idle";
        }
        updateFlags();
    });

    resetButton?.addEventListener("click", () => {
        const confirmed = window.confirm(
            "Clear all locally saved draft and published content for this page?"
        );
        if (!confirmed) {
            return;
        }
        if (saveTimer !== undefined) {
            clearTimeout(saveTimer);
            saveTimer = undefined;
        }
        draft.clear();
        published = new Map();
        dirty = false;
        try {
            localStorage.removeItem(storageKey);
        } catch {
            // Storage can be unavailable in private or restricted contexts.
        }
        api.replacePlaceholders(new Map());
        providerElement.saveStatus = "idle";
        showNotice("");
        updateFlags();
    });

    if (published.size > 0) {
        api.replacePlaceholders(new Map(published));
    }
    updateFlags();
    providerElement.canEdit = true;

    const localDrawerHint =
        "Edits autosave in this browser. Publish copies the saved draft to the locally stored published page.";
    const syncDrawerHint = (): boolean => {
        const drawerHint = providerElement.querySelector<HTMLElement>(
            "[data-raurus-drawer-hint]"
        );
        if (drawerHint === null) {
            return false;
        }
        drawerHint.textContent = localDrawerHint;
        return true;
    };
    if (!syncDrawerHint()) {
        const observer = new MutationObserver(() => {
            if (syncDrawerHint()) {
                observer.disconnect();
            }
        });
        observer.observe(providerElement, { childList: true, subtree: true });
    }
};

void main().catch((error: unknown) => {
    console.error(error);
    const statusElement = document.querySelector<HTMLElement>("#local-status");
    if (statusElement !== null) {
        statusElement.textContent =
            error instanceof Error && error.message.length > 0
                ? error.message
                : "Unable to start the Raurus example.";
        statusElement.hidden = false;
    }
});

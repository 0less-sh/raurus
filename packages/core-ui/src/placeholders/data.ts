import type { Data } from "./types";

export const readPlaceholderData = (el: HTMLElement, id: string): Data => {
    if (el.tagName === "IMG") {
        return {
            placeholder_id: id,
            type: "image",
            url: el.getAttribute("src") ?? "",
        };
    }

    if (el.tagName === "A") {
        return {
            placeholder_id: id,
            type: "link",
            link: el.getAttribute("href") ?? "",
            text: el.textContent ?? "",
        };
    }

    return {
        placeholder_id: id,
        type: "text",
        content: el.innerHTML,
    };
};

export const applyPlaceholderData = (el: HTMLElement, data: Data): void => {
    if (data.type === "text") {
        if (el.innerHTML !== data.content) {
            el.innerHTML = data.content;
        }
        return;
    }

    if (data.type === "image") {
        if (el.tagName === "IMG") {
            if (data.url.length === 0) {
                if (el.hasAttribute("src")) {
                    el.removeAttribute("src");
                }
            } else if (el.getAttribute("src") !== data.url) {
                el.setAttribute("src", data.url);
            }
        }
        return;
    }

    if (el.tagName === "A" && (el.getAttribute("href") ?? "") !== data.link) {
        el.setAttribute("href", data.link);
    }

    if ((el.textContent ?? "") !== data.text) {
        el.textContent = data.text;
    }
};

export const samePlaceholderData = (
    left: Data | undefined,
    right: Data
): boolean => {
    if (
        !left ||
        left.placeholder_id !== right.placeholder_id ||
        left.type !== right.type
    ) {
        return false;
    }

    if (left.type === "text" && right.type === "text") {
        return left.content === right.content;
    }

    if (left.type === "image" && right.type === "image") {
        return left.url === right.url;
    }

    if (left.type === "link" && right.type === "link") {
        return left.link === right.link && left.text === right.text;
    }

    return false;
};

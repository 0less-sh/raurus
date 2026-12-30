import "@raurus/core";
import { connectBrowserRaurus } from "@raurus/browser";

const APP_THEME_STORAGE_KEY = "app-theme";

type AppTheme = "dark" | "light";

const isAppTheme = (value: string | null): value is AppTheme =>
    value === "dark" || value === "light";

const initializeAppTheme = (): void => {
    const themeToggle =
        document.querySelector<HTMLButtonElement>("#app-theme-toggle");
    const applyAppTheme = (theme: AppTheme): void => {
        document.documentElement.classList.toggle("dark", theme === "dark");

        if (themeToggle !== null) {
            themeToggle.textContent =
                theme === "dark" ? "Site theme: Dark" : "Site theme: Light";
        }
    };
    const storedTheme = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
    const initialTheme: AppTheme = isAppTheme(storedTheme)
        ? storedTheme
        : document.documentElement.classList.contains("dark")
          ? "dark"
          : "light";

    applyAppTheme(initialTheme);
    themeToggle?.addEventListener("click", () => {
        const nextTheme: AppTheme = document.documentElement.classList.contains(
            "dark"
        )
            ? "light"
            : "dark";

        applyAppTheme(nextTheme);
        window.localStorage.setItem(APP_THEME_STORAGE_KEY, nextTheme);
    });
};

const main = async (): Promise<void> => {
    initializeAppTheme();

    const pagePathElement = document.querySelector<HTMLElement>("#page-path");

    if (pagePathElement !== null) {
        pagePathElement.textContent = window.location.pathname;
    }

    const statusElement =
        document.querySelector<HTMLElement>("#browser-status");

    const showStatus = (message: string): void => {
        if (statusElement === null) {
            return;
        }
        statusElement.textContent = message;
        statusElement.hidden = message.length === 0;
    };

    const provider = document.querySelector<HTMLElement>("#page-provider");
    const session = await connectBrowserRaurus({
        provider: "#page-provider",
        onError: (error) => {
            showStatus(error.message);
        },
    }).finally(() => {
        provider?.removeAttribute("data-browser-loading");
    });

    const resetButton = document.querySelector<HTMLButtonElement>(
        "#reset-browser-content"
    );
    resetButton?.addEventListener("click", () => {
        const confirmed = window.confirm(
            "Clear all draft and published content saved in this browser for this page?"
        );
        if (!confirmed) {
            return;
        }
        showStatus("");
        void session.clear().then(
            () => {
                showStatus("");
            },
            () => undefined
        );
    });
};

void main().catch((error: unknown) => {
    console.error(error);
    document
        .querySelector("#page-provider")
        ?.removeAttribute("data-browser-loading");
    const statusElement =
        document.querySelector<HTMLElement>("#browser-status");
    if (statusElement !== null) {
        statusElement.textContent =
            error instanceof Error && error.message.length > 0
                ? error.message
                : "Unable to start the Raurus example.";
        statusElement.hidden = false;
    }
});

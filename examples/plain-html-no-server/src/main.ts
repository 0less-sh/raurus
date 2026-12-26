import "@raurus/core-ui";
import "@raurus/core-ui/style.css";
import { connectLocalRaurus } from "@raurus/local";

import "./style.css";

const main = async (): Promise<void> => {
    const statusElement = document.querySelector<HTMLElement>("#local-status");

    const showStatus = (message: string): void => {
        if (statusElement === null) {
            return;
        }
        statusElement.textContent = message;
        statusElement.hidden = message.length === 0;
    };

    const session = await connectLocalRaurus({
        provider: "#page-provider",
        onError: (error) => {
            showStatus(error.message);
        },
    });

    const resetButton = document.querySelector<HTMLButtonElement>(
        "#reset-local-content"
    );
    resetButton?.addEventListener("click", () => {
        const confirmed = window.confirm(
            "Clear all locally saved draft and published content for this page?"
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
    const statusElement = document.querySelector<HTMLElement>("#local-status");
    if (statusElement !== null) {
        statusElement.textContent =
            error instanceof Error && error.message.length > 0
                ? error.message
                : "Unable to start the Raurus example.";
        statusElement.hidden = false;
    }
});

// oxlint-disable-next-line typescript/triple-slash-reference -- staged type checks need this ambient CSS declaration
/// <reference path="../src/css.d.ts" />
import type { Preview } from "@storybook/web-components-vite";
import { html } from "lit";

import "../src/index";

const preview: Preview = {
    globalTypes: {
        editMode: {
            name: "Edit Mode",
            description: "Toggle visual editing mode",
            toolbar: {
                icon: "edit",
                items: [
                    { value: "false", icon: "eye", title: "View Mode" },
                    { value: "true", icon: "edit", title: "Edit Mode" },
                ],
                dynamicTitle: true,
            },
        },
    },
    decorators: [
        (Story, { globals }) =>
            html`<raurus-provider ?enable-edit=${globals.editMode === "true"}>
                ${Story()}
            </raurus-provider>`,
    ],
    parameters: {
        controls: {
            matchers: {
                color: /(?<color>background|color)$/iu,
                date: /Date$/iu,
            },
        },
    },
    initialGlobals: { editMode: "false" },
};

export default preview;

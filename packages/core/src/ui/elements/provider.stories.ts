import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { expect } from "storybook/test";

interface RaurusProviderElement extends HTMLElement {
    api: { getEditMode: () => boolean };
}

const meta = {
    title: "Raurus/Provider",
    tags: ["ai-generated"],
    render: () => html`<output data-testid="edit-mode"></output>`,
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const readEditMode = async (
    canvasElement: HTMLElement,
    status: HTMLElement
) => {
    const provider =
        canvasElement.querySelector<RaurusProviderElement>("raurus-provider");

    if (!provider) {
        throw new Error("Missing raurus-provider in story");
    }

    status.textContent = provider.api.getEditMode() ? "ON" : "OFF";
    await expect(status).toHaveTextContent("OFF");
};

export const DefaultEditModeOff: Story = {
    play: async ({ canvas, canvasElement }) => {
        await readEditMode(canvasElement, canvas.getByTestId("edit-mode"));
    },
};

export const DefaultEditModeOn: Story = {
    render: () => html`<output data-testid="edit-mode"></output>`,
};

export const WithEditableContent: Story = {
    render: () => html`
        <raurus-editable id="provider-story-h1">
            <h1>Provider Wrapped Heading</h1>
        </raurus-editable>
    `,
    play: async ({ canvas }) => {
        const heading = canvas.getByText("Provider Wrapped Heading");
        await expect(heading).toBeVisible();
    },
};

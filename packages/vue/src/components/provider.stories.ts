import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect } from "storybook/test";
import { defineComponent, h } from "vue";

import { RaurusEditableText, useRaurus } from "../index";

const EditorStatus = defineComponent({
    name: "EditorStatus",
    setup() {
        const { editMode } = useRaurus();

        return () =>
            h(
                "output",
                { "data-testid": "edit-mode" },
                editMode ? "ON" : "OFF"
            );
    },
});

const meta = {
    title: "Raurus/Provider",
    component: EditorStatus,
    tags: ["ai-generated"],
    render: () => ({
        components: { EditorStatus },
        template: "<EditorStatus />",
    }),
} satisfies Meta;

export default meta;

type Story = StoryObj;

export const DefaultEditModeOff: Story = {
    play: async ({ canvas }) => {
        await expect(canvas.getByTestId("edit-mode")).toHaveTextContent("OFF");
    },
};

export const WithEditableContent: Story = {
    render: () => ({
        components: { RaurusEditableText },
        template: `<RaurusEditableText as="h1" id="provider-story-h1">Provider Wrapped Heading</RaurusEditableText>`,
    }),
    play: async ({ canvas }) => {
        const heading = canvas.getByText("Provider Wrapped Heading");
        await expect(heading).toBeVisible();
    },
};

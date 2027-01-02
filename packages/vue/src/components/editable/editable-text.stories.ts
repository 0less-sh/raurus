import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect } from "storybook/test";

import { RaurusEditableText } from "../../index";

const meta = {
    title: "Raurus/EditableText",
    component: RaurusEditableText,
    tags: ["ai-generated"],
    render: (args) => ({
        components: { RaurusEditableText },
        setup() {
            return { args };
        },
        template: `<RaurusEditableText v-bind="args">Heading text</RaurusEditableText>`,
    }),
    args: { as: "h1", id: "story-text-h1" },
} satisfies Meta<typeof RaurusEditableText>;

export default meta;

type Story = StoryObj<typeof meta>;

export const H1: Story = {
    play: async ({ canvas }) => {
        await expect(
            canvas.getByRole("heading", { name: /heading text/iu })
        ).toBeVisible();
    },
};

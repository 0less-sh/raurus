import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect } from "storybook/test";

import { RaurusEditableLink } from "../../index";

const meta = {
    title: "Raurus/EditableLink",
    component: RaurusEditableLink,
    tags: ["ai-generated"],
    render: (args) => ({
        components: { RaurusEditableLink },
        setup() {
            return { args };
        },
        template: `<RaurusEditableLink v-bind="args">Learn more</RaurusEditableLink>`,
    }),
    args: { href: "https://example.com", id: "story-link" },
} satisfies Meta<typeof RaurusEditableLink>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
    play: async ({ canvas }) => {
        const link = canvas.getByRole("link", { name: /learn more/iu });
        await expect(link).toBeVisible();
    },
};

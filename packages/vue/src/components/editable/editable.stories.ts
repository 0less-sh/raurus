import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect } from "storybook/test";

import { RaurusEditable } from "../../index";

const meta = {
    title: "Raurus/Editable",
    component: RaurusEditable,
    tags: ["ai-generated"],
    render: () => ({
        components: { RaurusEditable },
        template: `<RaurusEditable id="story-h1"><h1>Welcome to Raurus</h1></RaurusEditable>`,
    }),
} satisfies Meta<typeof RaurusEditable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const H1: Story = {
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", {
            name: /welcome to raurus/iu,
        });

        await expect(heading).toBeVisible();
    },
};

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { RaurusEditable } from "../index";

const meta = {
    title: "Raurus/Editable",
    component: RaurusEditable,
    tags: ["ai-generated"],
    args: { id: "story-h1" },
    render: (args) => (
        <RaurusEditable {...args}>
            <h1>Welcome to Raurus</h1>
        </RaurusEditable>
    ),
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

export const H2: Story = {
    args: { id: "story-h2" },
    render: (args) => (
        <RaurusEditable {...args}>
            <h2>Section Heading</h2>
        </RaurusEditable>
    ),
};

export const H3: Story = {
    args: { id: "story-h3" },
    render: (args) => (
        <RaurusEditable {...args}>
            <h3>Subsection</h3>
        </RaurusEditable>
    ),
};

export const H4: Story = {
    args: { id: "story-h4" },
    render: (args) => (
        <RaurusEditable {...args}>
            <h4>Smaller Heading</h4>
        </RaurusEditable>
    ),
};

export const H5: Story = {
    args: { id: "story-h5" },
    render: (args) => (
        <RaurusEditable {...args}>
            <h5>Even Smaller</h5>
        </RaurusEditable>
    ),
};

export const H6: Story = {
    args: { id: "story-h6" },
    render: (args) => (
        <RaurusEditable {...args}>
            <h6>Tiny Heading</h6>
        </RaurusEditable>
    ),
};

export const Div: Story = {
    args: { id: "story-div" },
    render: (args) => (
        <>
            <RaurusEditable {...args}>
                <div>Some block content here</div>
            </RaurusEditable>
            <br />
            <RaurusEditable id="story2-div">
                <div>Another editable div</div>
            </RaurusEditable>
        </>
    ),
};

export const P: Story = {
    args: { id: "story-p" },
    render: (args) => (
        <RaurusEditable {...args}>
            <p>
                A paragraph of editable text. Click to select, click again to
                edit.
            </p>
        </RaurusEditable>
    ),
};

export const Span: Story = {
    args: { id: "story-span" },
    render: (args) => (
        <RaurusEditable {...args}>
            <span>Inline text content</span>
        </RaurusEditable>
    ),
};

export const Link: Story = {
    args: { id: "story-link" },
    render: (args) => (
        <RaurusEditable {...args}>
            <a href="https://example.com">Clickable link</a>
        </RaurusEditable>
    ),
};

export const MultipleHeadings: Story = {
    args: { id: "multi-h1" },
    render: (args) => (
        <>
            <RaurusEditable {...args}>
                <h1>Title</h1>
            </RaurusEditable>
            <RaurusEditable id="multi-h2">
                <h2>Chapter</h2>
            </RaurusEditable>
            <RaurusEditable id="multi-h3">
                <h3>Section</h3>
            </RaurusEditable>
        </>
    ),
};

export const CssCheck: Story = {
    args: { id: "css-check-title" },
    render: (args) => (
        <RaurusEditable {...args}>
            <h1 className="raurus:text-red-500">CssCheck</h1>
        </RaurusEditable>
    ),
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", { name: /csscheck/iu });
        await expect(getComputedStyle(heading).color).toBe(
            "oklch(0.637 0.237 25.331)"
        );
    },
};

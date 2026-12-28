import type { Meta, StoryObj } from "@storybook/web-components-vite";
import { html } from "lit";
import { expect } from "storybook/test";

const meta = {
    title: "Raurus/Editable",
    tags: ["ai-generated"],
    render: () => html`
        <raurus-editable id="story-h1">
            <h1>Welcome to Raurus</h1>
        </raurus-editable>
    `,
} satisfies Meta;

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
    render: () => html`
        <raurus-editable id="story-h2">
            <h2>Section Heading</h2>
        </raurus-editable>
    `,
};

export const H3: Story = {
    render: () => html`
        <raurus-editable id="story-h3">
            <h3>Subsection</h3>
        </raurus-editable>
    `,
};

export const H4: Story = {
    render: () => html`
        <raurus-editable id="story-h4">
            <h4>Smaller Heading</h4>
        </raurus-editable>
    `,
};

export const H5: Story = {
    render: () => html`
        <raurus-editable id="story-h5">
            <h5>Even Smaller</h5>
        </raurus-editable>
    `,
};

export const H6: Story = {
    render: () => html`
        <raurus-editable id="story-h6">
            <h6>Tiny Heading</h6>
        </raurus-editable>
    `,
};

export const Div: Story = {
    render: () => html`
        <raurus-editable id="story-div">
            <div>Some block content here</div>
        </raurus-editable>
        <br />
        <raurus-editable id="story2-div">
            <div>Another editable div</div>
        </raurus-editable>
    `,
};

export const P: Story = {
    render: () => html`
        <raurus-editable id="story-p">
            <p>
                A paragraph of editable text. Click to select, click again to
                edit.
            </p>
        </raurus-editable>
    `,
};

export const Span: Story = {
    render: () => html`
        <raurus-editable id="story-span">
            <span>Inline text content</span>
        </raurus-editable>
    `,
};

export const Link: Story = {
    render: () => html`
        <raurus-editable id="story-link">
            <a href="https://example.com">Clickable link</a>
        </raurus-editable>
    `,
};

export const MultipleHeadings: Story = {
    render: () => html`
        <raurus-editable id="multi-h1">
            <h1>Title</h1>
        </raurus-editable>
        <raurus-editable id="multi-h2">
            <h2>Chapter</h2>
        </raurus-editable>
        <raurus-editable id="multi-h3">
            <h3>Section</h3>
        </raurus-editable>
    `,
};

export const CssCheck: Story = {
    render: () => html`
        <raurus-editable id="css-check-title">
            <h1 class="raurus:text-red-500">CssCheck</h1>
        </raurus-editable>
    `,
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", { name: /csscheck/iu });
        await expect(getComputedStyle(heading).color).toBe(
            "oklch(0.637 0.237 25.331)"
        );
    },
};

import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "@/components/site-layout";

const guideImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%237c3aed'/%3E%3C/svg%3E";

const GuidePage = () => (
    <SiteLayout>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Guide
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-guide-title"
        >
            Edit any page in a few steps
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-guide-intro"
        >
            Open a page while signed in as the owner, enter Edit mode, then
            choose a placeholder to update.
        </RaurusEditableText>
        <RaurusEditableImage
            alt="Editing workflow"
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-guide-image"
            src={guideImage}
        />
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-guide-step-one-title"
            >
                1. Sign in
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-guide-step-one-text"
            >
                Open /_raurus and complete owner setup or log in.
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-guide-step-two-title"
            >
                2. Edit in place
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-guide-step-two-text"
            >
                Click Edit page, select a highlighted placeholder, and update
                its content.
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-guide-step-three-title"
            >
                3. Publish
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-guide-step-three-text"
            >
                Save drafts as you go, then publish the page when the content is
                ready for visitors.
            </RaurusEditableText>
        </section>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="/features"
            id="tanstack-cf-guide-link"
        >
            Explore features
        </RaurusEditableLink>
    </SiteLayout>
);

export const Route = createFileRoute("/guide")({
    component: GuidePage,
});

import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "@/components/site-layout";

const aboutImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%23d97706'/%3E%3C/svg%3E";

const AboutPage = () => (
    <SiteLayout>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            About
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-about-title"
        >
            Built for framework-native content editing
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-about-intro"
        >
            Raurus is a visual editing layer for modern web frameworks, designed
            to stay out of the way of your components.
        </RaurusEditableText>
        <RaurusEditableImage
            alt="About Raurus"
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-about-image"
            src={aboutImage}
        />
        <RaurusEditableText
            as="p"
            className="text-base text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-about-body-one"
        >
            This example pairs the adapter with a built-in backend that handles
            authentication, drafts, publishing, and asset storage.
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-base text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-about-body-two"
        >
            Use the header navigation to move between pages; each page keeps its
            own placeholders and snapshots.
        </RaurusEditableText>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="https://raurus.dev"
            id="tanstack-cf-about-link"
        >
            Visit raurus.dev
        </RaurusEditableLink>
    </SiteLayout>
);

export const Route = createFileRoute("/about")({
    component: AboutPage,
});

import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "@/components/site-layout";

const featureImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%230d9488'/%3E%3C/svg%3E";

const FeaturesPage = () => (
    <SiteLayout>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Features
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-features-title"
        >
            Everything you need to edit pages in place
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-features-intro"
        >
            Raurus keeps editable content next to the components that render it,
            while the admin surface manages drafts and publishing.
        </RaurusEditableText>
        <RaurusEditableImage
            alt="Features overview"
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-features-image"
            src={featureImage}
        />
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-features-visual-title"
            >
                Visual editing
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-features-visual-text"
            >
                Select an editable field on the page and edit it directly, with
                the Drawer kept in sync.
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-features-draft-title"
            >
                Draft and publish
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-features-draft-text"
            >
                Owners save changes as drafts and publish a page snapshot when
                the content is ready.
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-features-adapters-title"
            >
                Framework adapters
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-features-adapters-text"
            >
                Load page snapshots from your server and keep navigation in sync
                with the current URL.
            </RaurusEditableText>
        </section>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="/guide"
            id="tanstack-cf-features-link"
        >
            Read the guide
        </RaurusEditableLink>
    </SiteLayout>
);

export const Route = createFileRoute("/features")({
    component: FeaturesPage,
});

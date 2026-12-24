import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "@/components/site-layout";

const PricingPage = () => (
    <SiteLayout>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Pricing
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-pricing-title"
        >
            Simple plans for every stage
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-pricing-intro"
        >
            Every plan name, price, and description on this page is an editable
            placeholder.
        </RaurusEditableText>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-pricing-starter-title"
            >
                Starter - Free
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-pricing-starter-text"
            >
                For personal sites and prototypes. Includes local editing,
                drafts, and publishing.
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-pricing-team-title"
            >
                Team - $19 / month
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-pricing-team-text"
            >
                For teams collaborating on marketing pages with a shared owner
                account and review workflow.
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-pricing-studio-title"
            >
                Studio - Custom
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-pricing-studio-text"
            >
                For agencies managing many sites with custom storage and
                deployment targets.
            </RaurusEditableText>
        </section>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="/contact"
            id="tanstack-cf-pricing-link"
        >
            Talk to us
        </RaurusEditableLink>
    </SiteLayout>
);

export const Route = createFileRoute("/pricing")({
    component: PricingPage,
});

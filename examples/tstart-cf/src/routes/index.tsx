import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "@/components/site-layout";

const coverImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%233b82f6'/%3E%3C/svg%3E";

const HomePage = () => (
    <SiteLayout>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            TanStack Start on Cloudflare example
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-hero-title"
        >
            Welcome to Raurus
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-hero-subtitle"
        >
            Select this text in edit mode, then click again to edit it directly
            on the page.
        </RaurusEditableText>
        <RaurusEditableImage
            alt="Example cover"
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-hero-image"
            src={coverImage}
        />
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="https://raurus.dev"
            id="tanstack-cf-hero-link"
        >
            Learn more
        </RaurusEditableLink>
    </SiteLayout>
);

export const Route = createFileRoute("/")({
    component: HomePage,
});

import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "@/components/site-layout";

const contactImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%23e11d48'/%3E%3C/svg%3E";

const ContactPage = () => (
    <SiteLayout>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Contact
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-contact-title"
        >
            Get in touch
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-contact-intro"
        >
            Questions about Raurus or this example? Use the details below or
            explore the rest of the site.
        </RaurusEditableText>
        <RaurusEditableImage
            alt="Contact Raurus"
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-contact-image"
            src={contactImage}
        />
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-contact-email-title"
            >
                Email
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-contact-email-text"
            >
                hello@raurus.dev
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-contact-community-title"
            >
                Community
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-contact-community-text"
            >
                Open an issue or start a discussion in the repository.
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-contact-location-title"
            >
                Location
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-contact-location-text"
            >
                Remote-first, built for teams anywhere.
            </RaurusEditableText>
        </section>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="mailto:hello@raurus.dev"
            id="tanstack-cf-contact-link"
        >
            Email us
        </RaurusEditableLink>
    </SiteLayout>
);

export const Route = createFileRoute("/contact")({
    component: ContactPage,
});

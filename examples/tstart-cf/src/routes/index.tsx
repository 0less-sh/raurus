import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

const coverImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%233b82f6'/%3E%3C/svg%3E";

const content = (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6 py-16">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            TanStack Start + Vite+ example
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-hero-title"
        >
            Welcome to Raurus
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-hero-subtitle"
        >
            Select this text in edit mode, then click again to edit it directly
            on the page.
        </RaurusEditableText>
        <RaurusEditableImage
            alt="Example cover"
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-hero-image"
            src={coverImage}
        />
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="https://raurus.dev"
            id="tanstack-hero-link"
        >
            Learn more
        </RaurusEditableLink>
    </main>
);

const Home = () => content;

export const Route = createFileRoute("/")({
    component: Home,
});

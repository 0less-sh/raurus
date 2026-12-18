import { RaurusEditable, RaurusPageProvider } from "@raurus/react";
import { createFileRoute } from "@tanstack/react-router";

const coverImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%233b82f6'/%3E%3C/svg%3E";

const content = (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6 py-16">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
            TanStack Start + Vite+ example
        </p>
        <RaurusEditable id="tanstack-hero-title">
            <h1 className="text-4xl font-semibold tracking-tight">
                Welcome to Raurus
            </h1>
        </RaurusEditable>
        <RaurusEditable id="tanstack-hero-subtitle">
            <p className="text-lg text-zinc-600">
                Select this text in edit mode, then click again to edit it
                directly on the page.
            </p>
        </RaurusEditable>
        <RaurusEditable id="tanstack-hero-image">
            <img
                alt="Example cover"
                className="h-40 w-full rounded-xl object-cover"
                src={coverImage}
            />
        </RaurusEditable>
        <RaurusEditable id="tanstack-hero-link">
            <a
                className="text-sm font-medium text-blue-600 underline"
                href="https://raurus.dev"
            >
                Learn more
            </a>
        </RaurusEditable>
    </main>
);

const Home = () => (
    <RaurusPageProvider
        pageId="home"
        adminPath="/_raurus"
        fallback={
            <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6 py-16">
                <p className="text-sm text-zinc-500">Loading page…</p>
            </main>
        }
    >
        {content}
    </RaurusPageProvider>
);

export const Route = createFileRoute("/")({
    component: Home,
});

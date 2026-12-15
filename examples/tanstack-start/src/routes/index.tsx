import { RaurusEditable } from "@raurus/react";
import { createFileRoute } from "@tanstack/react-router";

const Home = () => (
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
    </main>
);

export const Route = createFileRoute("/")({
    component: Home,
});

import { RaurusStartProvider } from "@raurus/tstart-react";
import { loadRaurusStartSnapshot } from "@raurus/tstart-react/server";
import {
    HeadContent,
    Link,
    Scripts,
    createRootRoute,
} from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import type { ReactNode } from "react";

import { SiteLayout } from "@/components/site-layout";
import { raurus } from "@/lib/raurus";

import appCss from "../styles.css?url";
import raurusCss from "@raurus/tstart-react/style.css?url";

const getPageSnapshot = createServerFn({ method: "GET" }).handler(async () =>
    loadRaurusStartSnapshot(raurus)
);

const NotFound = () => (
    <>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            404
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
            Page not found
        </h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-300">
            The page you are looking for does not exist or may have moved.
        </p>
        <Link
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            to="/"
        >
            Back to home
        </Link>
    </>
);

const RootDocument = ({ children }: Readonly<{ children: ReactNode }>) => {
    const snapshot = Route.useLoaderData();
    return (
        <html className="dark" lang="en">
            <head>
                <HeadContent />
            </head>
            <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased dark:bg-zinc-950 dark:text-zinc-50">
                <SiteLayout>
                    <RaurusStartProvider
                        snapshot={snapshot}
                        fallback={
                            <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                Loading page…
                            </p>
                        }
                    >
                        {children}
                    </RaurusStartProvider>
                </SiteLayout>
                <Scripts />
            </body>
        </html>
    );
};

export const Route = createRootRoute({
    notFoundComponent: NotFound,
    loader: async () => await getPageSnapshot(),
    head: () => ({
        meta: [
            { charSet: "utf-8" },
            {
                name: "viewport",
                content: "width=device-width, initial-scale=1",
            },
            { title: "TanStack Start + Raurus" },
        ],
        links: [
            { rel: "stylesheet", href: raurusCss },
            { rel: "stylesheet", href: appCss },
        ],
    }),
    shellComponent: RootDocument,
});

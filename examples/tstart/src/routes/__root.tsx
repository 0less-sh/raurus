import { loadRaurusStartSnapshot } from "@raurus/tstart-react/server";
import {
    HeadContent,
    Link,
    Scripts,
    createRootRoute,
} from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import type { ReactNode } from "react";

import { ExampleRaurusStartProvider } from "@/components/raurus-start-provider";
import { SiteLayout } from "@/components/site-layout";
import { pagePaths } from "@/i18n/page-paths";
import { raurus } from "@/lib/raurus";
import * as m from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

import appCss from "../styles.css?url";
import raurusCss from "@raurus/tstart-react/style.css?url";

const getPageSnapshot = createServerFn({ method: "GET" }).handler(async () =>
    loadRaurusStartSnapshot(raurus, {
        locale: getLocale(),
        pagePaths,
    })
);

const NotFound = () => (
    <>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            404
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
            {m.notFound_title()}
        </h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-300">
            {m.notFound_description()}
        </p>
        <Link
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            to="/"
        >
            {m.notFound_back()}
        </Link>
    </>
);

const RootDocument = ({ children }: Readonly<{ children: ReactNode }>) => {
    const snapshot = Route.useLoaderData();
    return (
        <html className="dark" data-raurus-theme="dark" lang={getLocale()}>
            <head>
                <HeadContent />
            </head>
            <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased dark:bg-zinc-950 dark:text-zinc-50">
                <SiteLayout>
                    <ExampleRaurusStartProvider
                        snapshot={snapshot}
                        fallback={
                            <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                Loading page…
                            </p>
                        }
                    >
                        {children}
                    </ExampleRaurusStartProvider>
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

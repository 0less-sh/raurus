import { RaurusPageProvider } from "@raurus/react";
import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";
import raurusCss from "@raurus/react/style.css?url";

const RootDocument = ({ children }: Readonly<{ children: ReactNode }>) => (
    <html className="dark" lang="en">
        <head>
            <HeadContent />
        </head>
        <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased dark:bg-zinc-950 dark:text-zinc-50">
            <RaurusPageProvider
                fallback={
                    <p className="p-6 text-sm text-zinc-500 dark:text-zinc-400">
                        Loading page…
                    </p>
                }
            >
                {children}
            </RaurusPageProvider>
            <Scripts />
        </body>
    </html>
);

export const Route = createRootRoute({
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

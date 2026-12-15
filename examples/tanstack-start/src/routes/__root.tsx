import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { RaurusProvider } from "../components/raurus-provider";

import appCss from "../styles.css?url";
import raurusCss from "@raurus/core-ui/style.css?url";

const RootDocument = ({ children }: Readonly<{ children: ReactNode }>) => (
    <html lang="en">
        <head>
            <HeadContent />
        </head>
        <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased">
            <RaurusProvider>{children}</RaurusProvider>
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

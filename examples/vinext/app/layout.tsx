import "@raurus/vinext/style.css";
import { RaurusVinextProvider } from "@raurus/vinext";
import { loadRaurusVinextSnapshot } from "@raurus/vinext/server";
import { cookies, headers } from "next/headers";
import type { ReactNode } from "react";

import { SiteLayout } from "../components/site-layout";
import { raurus } from "../lib/raurus";

import "./globals.css";

const requestOrigin = (
    host: string | null,
    protocol: string | null
): string => {
    if (host === null || host.length === 0) {
        return "http://localhost:3001";
    }
    const scheme =
        protocol ??
        (host.startsWith("localhost") || host.startsWith("127.0.0.1")
            ? "http"
            : "https");
    return `${scheme}://${host}`;
};

const RootLayout = async ({ children }: Readonly<{ children: ReactNode }>) => {
    const requestHeaders = await headers();
    const cookieStore = await cookies();
    const host =
        requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
    const protocol = requestHeaders.get("x-forwarded-proto");
    const snapshot = await loadRaurusVinextSnapshot(raurus, {
        headers: requestHeaders,
        cookies: cookieStore.getAll(),
        origin: requestOrigin(host, protocol),
    });
    return (
        <html className="dark" lang="en">
            <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased dark:bg-zinc-950 dark:text-zinc-50">
                <SiteLayout>
                    <RaurusVinextProvider
                        snapshot={snapshot}
                        fallback={
                            <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                Loading page…
                            </p>
                        }
                    >
                        {children}
                    </RaurusVinextProvider>
                </SiteLayout>
            </body>
        </html>
    );
};

export default RootLayout;

import "@raurus/vinext/style.css";
import { RaurusVinextProvider } from "@raurus/vinext";
import { loadRaurusVinextSnapshot } from "@raurus/vinext/server";
import { cookies, headers } from "next/headers";
import type { ReactNode } from "react";

import { env } from "../lib/env";
import { raurus } from "../lib/raurus";

import "./globals.css";

const RootLayout = async ({ children }: Readonly<{ children: ReactNode }>) => {
    const requestHeaders = await headers();
    const cookieStore = await cookies();
    const snapshot = await loadRaurusVinextSnapshot(raurus, {
        headers: requestHeaders,
        cookies: cookieStore.getAll(),
        origin: env.BETTER_AUTH_URL,
    });
    return (
        <html className="dark" lang="en">
            <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased dark:bg-zinc-950 dark:text-zinc-50">
                <RaurusVinextProvider
                    snapshot={snapshot}
                    fallback={
                        <p className="p-6 text-sm text-zinc-500 dark:text-zinc-400">
                            Loading page…
                        </p>
                    }
                >
                    {children}
                </RaurusVinextProvider>
            </body>
        </html>
    );
};

export default RootLayout;

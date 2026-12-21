import "@raurus/react/style.css";
import { RaurusPageProvider } from "@raurus/react";
import type { ReactNode } from "react";

import "./globals.css";

const RootLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
    <html className="dark" lang="en">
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
        </body>
    </html>
);

export default RootLayout;

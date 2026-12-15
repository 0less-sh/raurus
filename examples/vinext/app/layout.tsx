import "@raurus/core-ui/style.css";
import type { ReactNode } from "react";

import "./globals.css";
import { RaurusProvider } from "./raurus-provider";

const RootLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
    <html lang="en">
        <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased">
            <RaurusProvider>{children}</RaurusProvider>
        </body>
    </html>
);

export default RootLayout;

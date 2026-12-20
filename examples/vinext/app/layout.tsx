import "@raurus/react/style.css";
import type { ReactNode } from "react";

import "./globals.css";

const RootLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
    <html className="dark" lang="en">
        <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased dark:bg-zinc-950 dark:text-zinc-50">
            {children}
        </body>
    </html>
);

export default RootLayout;

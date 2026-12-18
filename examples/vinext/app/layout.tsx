import "@raurus/react/style.css";
import type { ReactNode } from "react";

import "./globals.css";

const RootLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
    <html lang="en">
        <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased">
            {children}
        </body>
    </html>
);

export default RootLayout;

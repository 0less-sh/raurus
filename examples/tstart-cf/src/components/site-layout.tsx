import type { ReactNode } from "react";

import { SiteNav } from "./site-nav";

export const SiteLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-12">
        <SiteNav />
        <main className="flex flex-1 flex-col justify-center gap-6">
            {children}
        </main>
    </div>
);

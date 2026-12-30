import "@raurus/vinext/style.css";
import { loadRaurusVinextSnapshot } from "@raurus/vinext/server";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { ExampleRaurusProvider } from "../../components/raurus-provider";
import { SiteLayout } from "../../components/site-layout";
import { pagePaths } from "../../i18n/page-paths";
import { routing } from "../../i18n/routing";
import { raurus } from "../../lib/raurus";
import deMessages from "../../messages/de.json";
import enMessages from "../../messages/en.json";

import "../globals.css";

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

const LocaleLayout = async ({
    children,
    params,
}: Readonly<{
    children: ReactNode;
    params: Promise<{ locale: string }>;
}>) => {
    const { locale: requestedLocale } = await params;

    if (!hasLocale(routing.locales, requestedLocale)) {
        notFound();
    }

    const locale = requestedLocale;
    const messages = locale === "de" ? deMessages : enMessages;
    const requestHeaders = await headers();
    const cookieStore = await cookies();
    const host =
        requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
    const protocol = requestHeaders.get("x-forwarded-proto");
    const snapshot = await loadRaurusVinextSnapshot(raurus, {
        headers: requestHeaders,
        cookies: cookieStore.getAll(),
        origin: requestOrigin(host, protocol),
        locale,
        pagePaths,
    });
    return (
        <html className="dark" data-raurus-theme="dark" lang={locale}>
            <body className="min-h-screen bg-zinc-50 font-sans text-black antialiased dark:bg-zinc-950 dark:text-zinc-50">
                <NextIntlClientProvider locale={locale} messages={messages}>
                    <SiteLayout>
                        <ExampleRaurusProvider
                            snapshot={snapshot}
                            fallback={
                                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                    Loading page…
                                </p>
                            }
                        >
                            {children}
                        </ExampleRaurusProvider>
                    </SiteLayout>
                </NextIntlClientProvider>
            </body>
        </html>
    );
};

export default LocaleLayout;

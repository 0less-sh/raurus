"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Link, usePathname } from "@/i18n/navigation";
import { pagePaths } from "@/i18n/page-paths";

const links = [
    { href: "/", label: "nav_home" },
    { href: "/features", label: "nav_features" },
    { href: "/pricing", label: "nav_pricing" },
    { href: "/guide", label: "nav_guide" },
    { href: "/blog/hello-world", label: "nav_blog" },
    { href: "/about", label: "nav_about" },
    { href: "/contact", label: "nav_contact" },
] as const;

const linkClass =
    "rounded-full px-3 py-1.5 text-sm font-medium transition-colors";
const inactiveClass =
    "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-50";
const activeClass =
    "bg-zinc-950 text-zinc-50 dark:bg-zinc-50 dark:text-zinc-950";

const APP_THEME_STORAGE_KEY = "app-theme";

type AppTheme = "dark" | "light";

const isAppTheme = (value: string | null): value is AppTheme =>
    value === "dark" || value === "light";

const applyAppTheme = (theme: AppTheme) => {
    document.documentElement.classList.toggle("dark", theme === "dark");
};

export const SiteNav = () => {
    const pathname = usePathname();
    const locale = useLocale();
    const t = useTranslations();
    const [appTheme, setAppTheme] = useState<AppTheme>("dark");

    useEffect(() => {
        const stored = window.localStorage.getItem(APP_THEME_STORAGE_KEY);

        if (isAppTheme(stored)) {
            applyAppTheme(stored);
            setAppTheme(stored);
        }
    }, []);

    const toggleAppTheme = () => {
        const nextTheme: AppTheme = appTheme === "dark" ? "light" : "dark";

        applyAppTheme(nextTheme);
        window.localStorage.setItem(APP_THEME_STORAGE_KEY, nextTheme);
        setAppTheme(nextTheme);
    };

    return (
        <nav
            aria-label="Primary"
            className="flex flex-wrap items-center gap-1.5 border-b border-zinc-200 pb-4 dark:border-zinc-800"
        >
            <span className="mr-2 text-sm font-semibold tracking-tight">
                Raurus
            </span>
            {links.map((link) => {
                const active =
                    pathname === link.href ||
                    (link.href !== "/" && pathname.startsWith(`${link.href}/`));

                return (
                    <Link
                        className={`${linkClass} ${active ? activeClass : inactiveClass}`}
                        href={link.href}
                        key={link.href}
                    >
                        {t(link.label)}
                    </Link>
                );
            })}
            <span className="ml-auto flex flex-wrap items-center gap-1.5">
                <button
                    className={`${linkClass} ${inactiveClass} cursor-pointer border-0 bg-transparent`}
                    data-app-theme-toggle=""
                    type="button"
                    onClick={toggleAppTheme}
                >
                    {t(
                        appTheme === "dark"
                            ? "theme_app_dark"
                            : "theme_app_light"
                    )}
                </button>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {t("locale_label")}
                </span>
                {(["en", "de"] as const).map((targetLocale) => {
                    const pageId = pagePaths.resolvePageId({
                        pathname,
                        locale,
                    });
                    const href = pagePaths.resolveHref({
                        pageId,
                        locale: targetLocale,
                    });

                    if (href === null) {
                        return null;
                    }

                    return (
                        <a
                            aria-current={
                                targetLocale === locale ? "true" : undefined
                            }
                            className={`${linkClass} ${
                                targetLocale === locale
                                    ? activeClass
                                    : inactiveClass
                            }`}
                            href={href}
                            hrefLang={targetLocale}
                            key={targetLocale}
                        >
                            {t(
                                targetLocale === "en"
                                    ? "locale_en"
                                    : "locale_de"
                            )}
                        </a>
                    );
                })}
            </span>
        </nav>
    );
};

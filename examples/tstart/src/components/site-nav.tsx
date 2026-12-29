import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import * as m from "@/paraglide/messages.js";
import { getLocale, localizeHref } from "@/paraglide/runtime.js";

const links = [
    { to: "/", label: m.nav_home },
    { to: "/features", label: m.nav_features },
    { to: "/pricing", label: m.nav_pricing },
    { to: "/guide", label: m.nav_guide },
    {
        to: "/blog/$slug",
        params: { slug: "hello-world" },
        label: m.nav_blog,
    },
    { to: "/about", label: m.nav_about },
    { to: "/contact", label: m.nav_contact },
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
    const location = useLocation();
    const { pathname } = location;
    const locale = getLocale();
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
                const path =
                    "params" in link ? `/blog/${link.params.slug}` : link.to;
                const active =
                    pathname === path ||
                    (path !== "/" && pathname.startsWith(`${path}/`));

                return (
                    <Link
                        className={`${linkClass} ${active ? activeClass : inactiveClass}`}
                        key={path}
                        params={"params" in link ? link.params : undefined}
                        to={link.to}
                    >
                        {link.label()}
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
                    {appTheme === "dark"
                        ? m.theme_app_dark()
                        : m.theme_app_light()}
                </button>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {m.locale_label()}
                </span>
                {(["en", "de"] as const).map((targetLocale) => {
                    const href = localizeHref(pathname, {
                        locale: targetLocale,
                    });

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
                            {targetLocale === "en"
                                ? m.locale_en()
                                : m.locale_de()}
                        </a>
                    );
                })}
            </span>
        </nav>
    );
};

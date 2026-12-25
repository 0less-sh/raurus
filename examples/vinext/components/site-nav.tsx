"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
    { href: "/", label: "Home" },
    { href: "/features", label: "Features" },
    { href: "/pricing", label: "Pricing" },
    { href: "/guide", label: "Guide" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
] as const;

const linkClass =
    "rounded-full px-3 py-1.5 text-sm font-medium transition-colors";
const inactiveClass =
    "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-50";
const activeClass =
    "bg-zinc-950 text-zinc-50 dark:bg-zinc-50 dark:text-zinc-950";

export const SiteNav = () => {
    const pathname = usePathname();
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
                        {link.label}
                    </Link>
                );
            })}
        </nav>
    );
};

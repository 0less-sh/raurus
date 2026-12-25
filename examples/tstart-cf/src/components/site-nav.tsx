import { Link, useLocation } from "@tanstack/react-router";

const links = [
    { to: "/", label: "Home" },
    { to: "/features", label: "Features" },
    { to: "/pricing", label: "Pricing" },
    { to: "/guide", label: "Guide" },
    { to: "/about", label: "About" },
    { to: "/contact", label: "Contact" },
] as const;

const linkClass =
    "rounded-full px-3 py-1.5 text-sm font-medium transition-colors";
const inactiveClass =
    "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-50";
const activeClass =
    "bg-zinc-950 text-zinc-50 dark:bg-zinc-50 dark:text-zinc-950";

export const SiteNav = () => {
    const { pathname } = useLocation();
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
                    pathname === link.to ||
                    (link.to !== "/" && pathname.startsWith(`${link.to}/`));
                return (
                    <Link
                        className={`${linkClass} ${active ? activeClass : inactiveClass}`}
                        key={link.to}
                        to={link.to}
                    >
                        {link.label}
                    </Link>
                );
            })}
        </nav>
    );
};

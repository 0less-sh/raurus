import { Link } from "fumadocs-core/link";
import { createElement, useEffect, useState } from "react";
import type { ComponentType, ReactNode } from "react";

import type {
    LandingEditableText,
    LandingEditorProps,
} from "@/components/landing-editor";

interface HomeLink {
    title: string;
    description: string;
    href: string;
}

interface HomeCommand {
    title: string;
    code: string;
}

interface SetupPath {
    number: string;
    title: string;
    description: string;
    href: string;
    badge: string;
}

interface Glyph {
    w: number;
    d: string;
}

export const content = {
    name: "Raurus",
    title: "Make your site editable, right on the page.",
    description:
        "Turn text, links, and images into editable fields. Change copy in place, save drafts, and publish when it feels right — with React, plain HTML, or no server at all.",
    links: [
        {
            title: "Get started",
            description:
                "Install Raurus and make your first editable page.",
            href: "/docs/getting-started",
        },
        {
            title: "Examples",
            description:
                "Five complete apps, from plain HTML to TanStack Start on Workers.",
            href: "/docs/examples",
        },
        {
            title: "How it works",
            description:
                "A quick tour of the Provider, Drafts, Publish, and adapters.",
            href: "/docs/architecture",
        },
    ] satisfies HomeLink[],
    commands: [
        {
            title: "pnpm",
            code: "pnpm add @raurus/react \\\n  @raurus/browser-react \\\n  @ui-sdk/core",
        },
        {
            title: "npm",
            code: "npm install @raurus/react \\\n  @raurus/browser-react \\\n  @ui-sdk/core",
        },
        {
            title: "yarn",
            code: "yarn add @raurus/react \\\n  @raurus/browser-react \\\n  @ui-sdk/core",
        },
        {
            title: "bun",
            code: "bun add @raurus/react \\\n  @raurus/browser-react \\\n  @ui-sdk/core",
        },
    ] satisfies HomeCommand[],
    paths: [
        {
            number: "01",
            title: "Plain HTML, no server",
            description:
                "Web Components and IndexedDB. No framework and no backend.",
            href: "/docs/examples#plain-html",
            badge: "Browser editing",
        },
        {
            number: "02",
            title: "React, no server",
            description:
                "React components with useRaurusBrowser for browser-only drafts.",
            href: "/docs/examples#react",
            badge: "Browser editing",
        },
        {
            number: "03",
            title: "React with a backend",
            description:
                "Owner login, server drafts, uploads, and the admin dashboard.",
            href: "/docs/examples#vinext",
            badge: "Server-backed",
        },
    ] satisfies SetupPath[],
};

const glyphs = {
    a: { w: 4, d: "M0 -3.25 4 -3.25 4 0.5M4 -1.5 0 -1.5 0 0 4 0" },
    r: { w: 3, d: "M0 0.5 0 -3.25 3.5 -3.25" },
    s: { w: 4, d: "M4.5 -3.25 0 -3.25 0 -1.5 4 -1.5 4 0 -0.5 0" },
    u: { w: 4, d: "M0 -3.75 0 0 4 0M4 -3.75 4 0.5" },
    " ": { w: 0.5, d: "" },
} satisfies Record<string, Glyph>;

const ascender = -6;
const descenderEnd = 2.25;
const tracking = 1.25;
const linePitch = 9.5;
const glyphMap = new Map<string, Glyph>(Object.entries(glyphs));
const advance = (char: string) =>
    (glyphMap.get(char)?.w ?? Infinity) + 1 + tracking;

function lettering(name: string) {
    const word = name.trim().toLowerCase();
    let x = 0.5;
    const paths: { d: string; x: number; y: number }[] = [];

    for (const char of word) {
        const glyph = glyphMap.get(char);

        if (glyph === undefined) {
            return;
        }

        if (glyph.d) {
            paths.push({ d: glyph.d, x, y: 0 });
        }

        x += advance(char);
    }

    const end = x - tracking - 0.5;
    const width = Math.max(end, 0);

    return { paths, width, end, rows: 1 };
}

function Barcode({ text }: { text: string }) {
    const bars: { y: number; h: number }[] = [];
    let y = 0;

    for (const char of text.slice(0, 8)) {
        const code = char.codePointAt(0) ?? 0;

        for (let bit = 6; bit >= 0; bit -= 1) {
            const h = Math.floor(code / 2 ** bit) % 2 === 1 ? 2 : 1;
            bars.push({ y, h });
            y += h + 1;
        }
    }

    return (
        <svg
            aria-hidden="true"
            viewBox={`0 0 10 ${y}`}
            className="w-3 shrink-0"
            style={{ height: `${y * 1.25}px` }}
        >
            {bars.map((bar) => (
                <rect
                    key={bar.y}
                    y={bar.y}
                    width={10}
                    height={bar.h}
                    fill="currentColor"
                />
            ))}
        </svg>
    );
}

function Sparkle({ className }: { className?: string }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className={className}
            fill="currentColor"
        >
            <path d="M12 0c.6 7.2 4.2 10.8 12 12-7.8 1.2-11.4 4.8-12 12-.6-7.2-4.2-10.8-12-12C7.8 10.8 11.4 7.2 12 0Z" />
        </svg>
    );
}

function PointerCursor({ className }: { className?: string }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 28 32"
            className={className}
            fill="none"
        >
            <path
                d="M4 3.5 23 14l-8.2 2.7L10.7 26 4 3.5Z"
                fill="currentColor"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
            />
        </svg>
    );
}

const plural = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? "" : "s"}`;

type LandingTextTag = "h1" | "h2" | "p" | "span";

function editableText(
    EditableText: LandingEditableText | undefined,
    id: string,
    tag: LandingTextTag,
    className: string | undefined,
    children: ReactNode
) {
    if (EditableText === undefined) {
        return createElement(tag, { className }, children);
    }

    return (
        <EditableText as={tag} className={className} id={id}>
            {children}
        </EditableText>
    );
}

function CommandTabs({ commands }: { commands: readonly HomeCommand[] }) {
    const [active, setActive] = useState(commands[0]?.title ?? "");
    const [copied, setCopied] = useState(false);
    const current = commands.find((item) => item.title === active) ?? commands[0];

    const copy = async () => {
        if (current === undefined) {
            return;
        }

        try {
            await navigator.clipboard.writeText(current.code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
        } catch {
            setCopied(false);
        }
    };

    return (
        <div className="overflow-hidden rounded-xl border border-current/20 bg-black/10 dark:bg-black/20">
            <div
                role="tablist"
                aria-label="Package manager"
                className="flex items-center gap-1 border-current/15 border-b px-2 pt-1.5"
            >
                {commands.map((option) => {
                    const selected = option.title === active;

                    return (
                        <button
                            key={option.title}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => {
                                setActive(option.title);
                                setCopied(false);
                            }}
                            className={`rounded-t-md px-2.5 py-1.5 font-mono text-[0.6875rem] transition-colors ${
                                selected
                                    ? "bg-current/12 font-semibold text-current"
                                    : "text-current/65 hover:text-current"
                            }`}
                        >
                            {option.title}
                        </button>
                    );
                })}
            </div>
            <div className="flex items-start gap-2 px-3.5 pt-3 pb-3">
                <pre className="min-w-0 flex-1 overflow-x-auto font-mono text-[0.6875rem] leading-relaxed sm:text-xs">
                    <code>{current?.code}</code>
                </pre>
                <button
                    type="button"
                    onClick={copy}
                    aria-label="Copy install command"
                    className="shrink-0 rounded-md border border-current/25 px-2 py-1 font-mono text-[0.5625rem] tracking-wide uppercase transition-colors hover:bg-current/10"
                >
                    {copied ? "Copied" : "Copy"}
                </button>
            </div>
        </div>
    );
}

export function HomePage() {
    const { name, title, description, links, commands, paths } = content;
    const [firstCommand] = commands;
    const [LandingEditor, setLandingEditor] =
        useState<ComponentType<LandingEditorProps> | null>(null);
    const said = name.trim().replace(/[.!?]+$/u, "");
    const letters = lettering(said);
    const linkCount = links.length;

    useEffect(() => {
        let disposed = false;
        let idleHandle: number | undefined;
        let timeoutHandle: number | undefined;

        const loadEditor = () => {
            void import("@/components/landing-editor").then(
                (module) => {
                    if (!disposed) {
                        setLandingEditor(() => module.LandingEditor);
                    }
                },
                (error: unknown) => {
                    if (!disposed) {
                        console.error(
                            "[raurus/docs] Could not load landing page editing.",
                            error
                        );
                    }
                }
            );
        };

        if (typeof window.requestIdleCallback === "function") {
            idleHandle = window.requestIdleCallback(loadEditor, {
                timeout: 1500,
            });
        } else {
            timeoutHandle = window.setTimeout(loadEditor, 250);
        }

        return () => {
            disposed = true;

            if (idleHandle !== undefined) {
                window.cancelIdleCallback(idleHandle);
            }

            if (timeoutHandle !== undefined) {
                window.clearTimeout(timeoutHandle);
            }
        };
    }, []);

    useEffect(() => {
        const root = document.documentElement;
        const syncRaurusTheme = () => {
            root.setAttribute(
                "data-raurus-theme",
                root.classList.contains("dark") ? "dark" : "light"
            );
        };
        const observer = new MutationObserver(syncRaurusTheme);

        observer.observe(root, {
            attributeFilter: ["class"],
            attributes: true,
        });

        return () => {
            observer.disconnect();
        };
    }, []);

    const measures: Record<`--${string}`, number> = {
        "--w": letters?.width ?? 60,
        "--b": 0,
        "--n": linkCount,
    };

    const renderLanding = (EditableText?: LandingEditableText) => (
        <div className="raurus-landing relative isolate w-full overflow-hidden">
            <div className="pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_75%)]">
                <div className="raurus-dots h-full w-full" />
            </div>

            <div className="@container mx-auto w-full max-w-(--fd-layout-width) px-4 pt-6 pb-20 md:px-4 md:pt-10">
                <div
                    style={measures}
                    className="grid grid-cols-1 [--u:min(1.3rem,(100cqw-4rem)/(var(--w)+4.5),10rem/(var(--b)+8.25))] md:grid-cols-[minmax(0,1fr)_16rem] md:[--u:min(1.6rem,(100cqw-21rem)/(var(--w)+4.5),14rem/(var(--b)+8.25),max(1rem,(100svh-9.5rem-var(--n)*5.25rem)/(var(--b)+6)))] lg:[--u:min(1.75rem,(100cqw-21rem)/(var(--w)+4.5),15rem/(var(--b)+8.25),max(1rem,(100svh-9.5rem-var(--n)*5.25rem)/(var(--b)+6)))]"
                >
                    <div className="flex min-w-0 flex-col">
                        <p className="bg-fd-primary text-fd-primary-foreground w-fit ps-4 pe-9 pt-2 pb-1 font-mono text-[0.6875rem] leading-5 [clip-path:polygon(0_0,calc(100%-1.25rem)_0,100%_100%,0_100%)]">
                            {said}. Documentation.
                        </p>

                        <div className="raurus-cover-shadow bg-fd-primary text-fd-primary-foreground relative grid flex-1 grid-cols-[0.75rem_minmax(0,1fr)] grid-rows-[auto_1fr_auto] gap-x-4 overflow-hidden ps-4 pe-5 pt-7 pb-8 [clip-path:polygon(0_0,100%_0,100%_100%,1.5rem_100%,0_calc(100%-1.5rem))] md:gap-x-6 md:pe-8 md:pt-9 md:pb-10">
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -top-24 -right-24 -z-10 size-80 rounded-full border-[1.25rem] border-current/10"
                            />
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -right-16 -bottom-24 -z-10 size-64 rounded-full border-[1rem] border-current/8"
                            />

                            <p className="col-start-1 row-span-3 row-start-1 flex rotate-180 items-center gap-y-4 self-end font-mono text-[0.6875rem] leading-3 [writing-mode:vertical-rl]">
                                <span>{plural(linkCount, "part")}</span>
                                <Barcode text={said} />
                            </p>

                            {letters ? (
                                <div className="col-start-2 flex items-start">
                                    <div className="relative">
                                        <svg
                                            role="img"
                                            aria-label={name}
                                            viewBox={`0 ${ascender} ${letters.width + 1.25} ${descenderEnd - ascender}`}
                                            className="h-[calc(var(--u)*(var(--b)+8.25))] w-[calc(var(--u)*(var(--w)+1.25))] shrink-0 overflow-visible"
                                        >
                                            <g
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth={1}
                                                strokeLinejoin="miter"
                                            >
                                                {letters.paths.map((path) => (
                                                    <path
                                                        key={`${path.x} ${path.y}`}
                                                        d={path.d}
                                                        transform={`translate(${path.x} ${path.y})`}
                                                    />
                                                ))}
                                            </g>
                                            <rect
                                                x={letters.end + 1.25}
                                                y={-0.5}
                                                width={
                                                    letters.width -
                                                    letters.end +
                                                    0.25
                                                }
                                                height={1}
                                                fill="currentColor"
                                            />
                                        </svg>
                                        <span
                                            aria-hidden="true"
                                            className="absolute top-0 left-0 size-2 -translate-x-1/2 -translate-y-1/2 border border-current bg-fd-primary"
                                        />
                                        <span
                                            aria-hidden="true"
                                            className="absolute top-0 right-0 size-2 translate-x-1/2 -translate-y-1/2 border border-current bg-fd-primary"
                                        />
                                        <span
                                            aria-hidden="true"
                                            className="absolute bottom-0 left-0 size-2 -translate-x-1/2 translate-y-1/2 border border-current bg-fd-primary"
                                        />
                                        <span
                                            aria-hidden="true"
                                            className="absolute right-0 bottom-0 size-2 translate-x-1/2 translate-y-1/2 border border-current bg-fd-primary"
                                        />
                                    </div>
                                    <span
                                        aria-hidden="true"
                                        className="-me-5 mt-[calc(var(--u)*(var(--b)+5.5))] h-(--u) min-w-[calc(var(--u)*3)] flex-1 bg-current md:-me-8"
                                    />
                                    <Sparkle className="raurus-sparkle absolute top-4 right-5 hidden size-5 opacity-90 md:block" />
                                </div>
                            ) : (
                                <p className="col-start-2 text-[clamp(2.5rem,7cqw,5.5rem)] leading-none font-black tracking-[-0.03em] text-balance [overflow-wrap:anywhere] [font-stretch:125%]">
                                    {name}
                                </p>
                            )}

                            <div className="relative col-start-2 row-start-3 pt-8">
                                {editableText(
                                    EditableText,
                                    "home-title",
                                    "h1",
                                    "max-w-[38rem] text-[1.75rem] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance [font-stretch:125%] sm:text-[2.25rem] lg:text-[2.625rem]",
                                    title
                                )}
                                {editableText(
                                    EditableText,
                                    "home-description",
                                    "p",
                                    "mt-5 max-w-[38rem] text-[1.0625rem] leading-relaxed text-pretty",
                                    description
                                )}
                                {firstCommand && (
                                    <div className="mt-6 max-w-[38rem]">
                                        {editableText(
                                            EditableText,
                                            "home-install-label",
                                            "p",
                                            "mb-2 font-mono text-[0.6875rem] leading-4 font-bold tracking-[0.14em] uppercase",
                                            "Add browser editing to a React app"
                                        )}
                                        <CommandTabs commands={commands} />
                                    </div>
                                )}
                                <PointerCursor className="raurus-cursor absolute top-2 right-2 hidden size-7 opacity-80 md:block" />
                            </div>
                        </div>
                    </div>

                    <div className="relative flex flex-col md:pl-3 lg:pl-5">
                        <nav
                            aria-label="Documentation"
                            className="pt-8 md:pt-[calc(2.75rem+var(--u)*6)]"
                        >
                            <ul className="flex flex-col gap-4">
                                {links.map((link) => (
                                    <li key={link.href + link.title}>
                                        <Link
                                            href={link.href}
                                            className="group focus-visible:outline-fd-foreground block outline-offset-2 focus-visible:outline-2"
                                        >
                                            <span className="bg-fd-primary text-fd-primary-foreground block w-fit max-w-full py-3 ps-4 pe-9 text-lg leading-6 font-bold transition-transform duration-200 [clip-path:polygon(0_0,calc(100%-1.25rem)_0,100%_50%,calc(100%-1.25rem)_100%,0_100%)] [font-stretch:112.5%] group-hover:translate-x-1 md:-ms-px md:ps-[calc(1rem+1px)] md:pe-10">
                                                {link.title}
                                            </span>
                                            <span className="mt-1.5 block px-4 text-sm text-pretty md:pe-0">
                                                {link.description}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>
                        <div className="mt-8 hidden items-center gap-3 px-4 text-xs text-fd-muted-foreground md:flex">
                            <Sparkle className="raurus-sparkle size-3 text-fd-primary" />
                            {editableText(
                                EditableText,
                                "home-tagline",
                                "span",
                                "font-mono tracking-wide",
                                "Draft, then publish. No fuss."
                            )}
                        </div>
                    </div>
                </div>

                <section
                    aria-label="Ways to use Raurus"
                    className="mt-14 md:mt-20"
                >
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <p className="font-mono text-[0.6875rem] font-bold tracking-[0.18em] text-fd-primary uppercase">
                                Pick your setup
                            </p>
                            {editableText(
                                EditableText,
                                "home-setup-title",
                                "h2",
                                "mt-2 text-2xl font-extrabold tracking-tight text-balance [font-stretch:118%] sm:text-3xl",
                                "Bring your own rendering layer."
                            )}
                        </div>
                        <Link
                            href="/docs/getting-started"
                            className="text-sm font-semibold text-fd-primary underline decoration-fd-primary/30 underline-offset-4 transition-colors hover:decoration-fd-primary"
                        >
                            Read the getting started guide →
                        </Link>
                    </div>

                    <div className="mt-6 grid gap-4 md:grid-cols-3">
                        {paths.map((path) => (
                            <Link
                                key={path.number}
                                href={path.href}
                                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-fd-border bg-fd-card/70 p-5 transition duration-200 hover:-translate-y-1 hover:border-fd-primary/45 hover:bg-fd-card hover:shadow-[0_20px_55px_-32px_hsl(270_90%_55%/0.6)]"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="font-mono text-xs font-bold text-fd-primary">
                                            {path.number}
                                        </span>
                                        <span className="rounded-full border border-fd-border px-2.5 py-0.5 font-mono text-[0.625rem] tracking-wide text-fd-muted-foreground uppercase">
                                            {path.badge}
                                        </span>
                                    </div>
                                    <h3 className="mt-5 text-lg font-bold tracking-tight [font-stretch:108%]">
                                        {path.title}
                                    </h3>
                                    <p className="mt-2 text-sm leading-relaxed text-fd-muted-foreground text-pretty">
                                        {path.description}
                                    </p>
                                </div>
                                <span className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-fd-primary">
                                    See the example
                                    <span className="transition-transform group-hover:translate-x-0.5">
                                        →
                                    </span>
                                </span>
                            </Link>
                        ))}
                    </div>
                </section>

                <section
                    aria-label="How Raurus works"
                    className="mt-14 md:mt-20"
                >
                    <div className="relative overflow-hidden rounded-2xl border border-fd-primary/20 bg-fd-card/60 p-5 sm:p-7">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-fd-primary/10 blur-3xl"
                        />
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div>
                                <p className="font-mono text-[0.6875rem] font-bold tracking-[0.18em] text-fd-primary uppercase">
                                    Under the hood
                                </p>
                                {editableText(
                                    EditableText,
                                    "home-architecture-title",
                                    "h2",
                                    "mt-2 text-2xl font-extrabold tracking-tight [font-stretch:118%]",
                                    "Authored content in. Published page out."
                                )}
                            </div>
                            <Link
                                href="/docs/architecture"
                                className="text-sm font-semibold text-fd-primary underline decoration-fd-primary/30 underline-offset-4 transition-colors hover:decoration-fd-primary"
                            >
                                See how it works →
                            </Link>
                        </div>

                        <ol className="mt-6 grid gap-3 sm:grid-cols-4">
                            {[
                                ["01", "Authored markup", "JSX props or HTML content render the defaults."],
                                ["02", "Placeholder store", "The Provider captures and mirrors editable fields."],
                                ["03", "Draft", "Edits autosave to the Draft, never straight to live."],
                                ["04", "Published page", "Publish swaps the whole page snapshot when it changed."],
                            ].map(([number, label, detail], index) => (
                                <li
                                    key={number}
                                    className="relative rounded-xl border border-fd-border bg-fd-background/70 p-4"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-[0.625rem] font-bold text-fd-primary">
                                            {number}
                                        </span>
                                        {index < 3 && (
                                            <span
                                                aria-hidden="true"
                                                className="hidden h-px flex-1 bg-fd-primary/25 sm:block"
                                            />
                                        )}
                                    </div>
                                    {editableText(
                                        EditableText,
                                        `home-step-${number}-label`,
                                        "p",
                                        "mt-3 text-sm font-bold tracking-tight [font-stretch:108%]",
                                        label
                                    )}
                                    {editableText(
                                        EditableText,
                                        `home-step-${number}-detail`,
                                        "p",
                                        "mt-1.5 text-xs leading-relaxed text-fd-muted-foreground",
                                        detail
                                    )}
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-fd-muted-foreground">
                    {editableText(
                        EditableText,
                        "home-footer-note",
                        "p",
                        undefined,
                        "Raurus is open source under MIT. This landing page is editable with Raurus — press Edit page to try it. Changes stay in your browser."
                    )}
                    <p className="font-mono">
                        Built with Astro + Fumadocs
                    </p>
                </footer>
            </div>
        </div>
    );

    if (LandingEditor !== null) {
        return <LandingEditor render={renderLanding} />;
    }

    return renderLanding();
}

"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

const NotFound = () => {
    const t = useTranslations();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                404
            </p>
            <h1 className="text-4xl font-semibold tracking-tight">
                {t("notFound_title")}
            </h1>
            <p className="text-lg text-zinc-600 dark:text-zinc-300">
                {t("notFound_description")}
            </p>
            <Link
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href="/"
            >
                {t("notFound_back")}
            </Link>
        </>
    );
};

export default NotFound;

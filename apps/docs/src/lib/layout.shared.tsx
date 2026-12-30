import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";

import { RaurusMark } from "@/components/brand-mark";

import { appName, githubUrl } from "./shared";

export function baseOptions(): BaseLayoutProps {
    return {
        nav: {
            title: (
                <span className="flex items-center gap-2">
                    <RaurusMark className="text-fd-primary size-5" />
                    <span>{appName}</span>
                </span>
            ),
        },
        githubUrl,
    };
}

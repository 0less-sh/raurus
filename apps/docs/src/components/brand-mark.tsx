export function RaurusMark({
    className = "size-5",
}: {
    className?: string;
}) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 32 32"
            fill="none"
            className={className}
        >
            <g
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d="M6 12V6h6" />
                <path d="M20 6h6v6" />
                <path d="M26 20v6h-6" />
                <path d="M12 26H6v-6" />
            </g>
            <path
                d="M12.5 10.5 22 14.6l-4.2 1.4-1.4 4.2-3.9-9.7Z"
                fill="currentColor"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinejoin="round"
            />
        </svg>
    );
}

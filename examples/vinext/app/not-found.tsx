const NotFound = () => (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-4 px-6 py-16">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            404
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
            Page not found
        </h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-300">
            The page you are looking for does not exist or may have moved.
        </p>
        <a
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="/"
        >
            Back to home
        </a>
    </main>
);

export default NotFound;

const Home = () => (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6 py-16">
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
            Vinext + Vite+ example
        </p>
        <raurus-editable id="vinext-hero-title">
            <h1 className="text-4xl font-semibold tracking-tight">
                Welcome to Raurus
            </h1>
        </raurus-editable>
        <raurus-editable id="vinext-hero-subtitle">
            <p className="text-lg text-zinc-600">
                Select this text in edit mode, then click again to edit it
                directly on the page.
            </p>
        </raurus-editable>
    </main>
);

export default Home;

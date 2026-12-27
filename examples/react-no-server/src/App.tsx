import { useRaurusLocal } from "@raurus/local-react";
import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
    RaurusProvider,
} from "@raurus/react";
import { useState } from "react";

const AUTHORED_COVER =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 420'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%232563eb'/%3E%3Cstop offset='1' stop-color='%230f172a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1200' height='420' fill='url(%23g)'/%3E%3Ccircle cx='930' cy='150' r='170' fill='%2360a5fa' fill-opacity='.35'/%3E%3Ccircle cx='760' cy='330' r='220' fill='%231e3a8a' fill-opacity='.55'/%3E%3C/svg%3E";

export const App = () => {
    const [notice, setNotice] = useState("");
    const local = useRaurusLocal({
        onError: (error) => {
            setNotice(error.message);
        },
    });

    const handleClear = (): void => {
        const confirmed = window.confirm(
            "Clear all locally saved draft and published content for this page?"
        );
        if (!confirmed) {
            return;
        }
        setNotice("");
        void local.clear().then(
            () => {
                setNotice("");
            },
            () => undefined
        );
    };

    if (!local.ready) {
        return (
            <div className="page">
                <output className="loading">Loading local content…</output>
            </div>
        );
    }

    return (
        <div className="page">
            <header className="masthead">
                <span className="brand">Raurus</span>
                <span className="badge">React · no server</span>
            </header>

            <RaurusProvider key={local.providerKey} {...local.providerProps}>
                <main className="content">
                    <section className="hero">
                        <p className="eyebrow">Browser-local React editing</p>
                        <RaurusEditableText as="h1" id="hero-title">
                            Edit this page with React and no backend
                        </RaurusEditableText>
                        <RaurusEditableText
                            as="p"
                            className="lead"
                            id="hero-subtitle"
                        >
                            This example uses <code>@raurus/react</code>{" "}
                            components with <code>@raurus/local-react</code> and{" "}
                            <code>@raurus/local</code> to keep its draft,
                            published content, and images in IndexedDB. No
                            server, auth, or database is required.
                        </RaurusEditableText>
                        <RaurusEditableImage
                            alt="Example cover"
                            className="cover"
                            id="hero-cover"
                            src={AUTHORED_COVER}
                        />
                        <div className="actions">
                            <RaurusEditableLink
                                className="button"
                                href="https://github.com/0less-sh/raurus"
                                id="hero-link"
                            >
                                Read the Raurus docs
                            </RaurusEditableLink>
                        </div>
                    </section>

                    <section
                        aria-label="What this example shows"
                        className="cards"
                    >
                        <article className="card">
                            <RaurusEditableText as="h2" id="card-one-title">
                                Draft and Publish
                            </RaurusEditableText>
                            <RaurusEditableText as="p" id="card-one-body">
                                Edits autosave to a local draft. Publish copies
                                that draft to the locally stored published page,
                                matching the server-backed workflow without any
                                network requests.
                            </RaurusEditableText>
                        </article>
                        <article className="card">
                            <RaurusEditableText as="h2" id="card-two-title">
                                Browser storage only
                            </RaurusEditableText>
                            <RaurusEditableText as="p" id="card-two-body">
                                Draft, Published content, and uploaded images
                                live in this browser's IndexedDB. Another
                                browser or cleared site data starts from the
                                authored React props again.
                            </RaurusEditableText>
                        </article>
                        <article className="card">
                            <RaurusEditableText as="h2" id="card-three-title">
                                React components first
                            </RaurusEditableText>
                            <RaurusEditableText as="p" id="card-three-body">
                                The page is a Vite React app using{" "}
                                <code>@raurus/react</code> components and{" "}
                                <code>@raurus/local-react</code>. No Raurus
                                server is loaded.
                            </RaurusEditableText>
                        </article>
                    </section>
                </main>
            </RaurusProvider>

            <footer className="footer">
                <p className="footer-note">
                    Demo shortcut: edit controls are always enabled because
                    there is no owner session. Local content is stored in this
                    browser and origin.
                </p>
                <button
                    className="reset"
                    id="reset-local-content"
                    onClick={handleClear}
                    type="button"
                >
                    Clear local content
                </button>
            </footer>
            <output className="status" hidden={notice.length === 0}>
                {notice}
            </output>
        </div>
    );
};

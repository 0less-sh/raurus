<script setup lang="ts">
import { useRaurusBrowser } from "@raurus/browser-vue";
import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
    RaurusProvider,
} from "@raurus/vue";
import { computed, onMounted, ref, watch } from "vue";

const AUTHORED_COVER =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 420'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%232563eb'/%3E%3Cstop offset='1' stop-color='%230f172a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1200' height='420' fill='url(%23g)'/%3E%3Ccircle cx='930' cy='150' r='170' fill='%2360a5fa' fill-opacity='.35'/%3E%3Ccircle cx='760' cy='330' r='220' fill='%231e3a8a' fill-opacity='.55'/%3E%3C/svg%3E";

const APP_THEME_STORAGE_KEY = "app-theme";
type AppTheme = "dark" | "light";

const isAppTheme = (value: string | null): value is AppTheme =>
    value === "dark" || value === "light";

const applyAppTheme = (theme: AppTheme): void => {
    document.documentElement.classList.toggle("dark", theme === "dark");
};

const readInitialAppTheme = (): AppTheme => {
    const stored = window.localStorage.getItem(APP_THEME_STORAGE_KEY);

    if (isAppTheme(stored)) {
        return stored;
    }

    return document.documentElement.classList.contains("dark")
        ? "dark"
        : "light";
};

const notice = ref("");
const appTheme = ref<AppTheme>(readInitialAppTheme());

const browser = useRaurusBrowser({
    onError: (error) => {
        notice.value = error.message;
    },
});

watch(appTheme, (theme) => {
    applyAppTheme(theme);
});

onMounted(() => {
    applyAppTheme(appTheme.value);
});

const toggleAppTheme = (): void => {
    const nextTheme: AppTheme = appTheme.value === "dark" ? "light" : "dark";

    window.localStorage.setItem(APP_THEME_STORAGE_KEY, nextTheme);
    appTheme.value = nextTheme;
};

const handleClear = (): void => {
    const confirmed = window.confirm(
        "Clear all draft and published content saved in this browser for this page?"
    );
    if (!confirmed) {
        return;
    }
    notice.value = "";
    void browser.clear().then(
        () => {
            notice.value = "";
        },
        () => undefined
    );
};

const pageId = computed(() =>
    browser.providerKey.value.slice(
        0,
        browser.providerKey.value.lastIndexOf(":")
    )
);
</script>

<template>
    <div v-if="!browser.ready.value" class="page">
        <output class="loading">Loading browser content…</output>
    </div>
    <div v-else class="page">
        <header class="masthead">
            <span class="brand">Raurus</span>
            <div class="masthead-actions">
                <span class="badge">Vue · no server</span>
                <button
                    class="reset"
                    data-app-theme-toggle=""
                    type="button"
                    @click="toggleAppTheme"
                >
                    {{
                        `Site theme: ${appTheme === "dark" ? "Dark" : "Light"}`
                    }}
                </button>
            </div>
        </header>

        <nav class="page-nav" aria-label="Dynamic URL examples">
            <a href="/">Home</a>
            <a href="/blog/hello-world">hello-world</a>
            <a href="/blog/second-post">second-post</a>
            <span class="page-path"> Page: <code>{{ pageId }}</code> </span>
        </nav>

        <RaurusProvider
            :key="browser.providerKey.value"
            v-bind="browser.providerProps.value"
        >
            <main class="content">
                <section class="hero">
                    <p class="eyebrow">Browser Vue editing</p>
                    <RaurusEditableText as="h1" id="hero-title">
                        Edit this page with Vue and no backend
                    </RaurusEditableText>
                    <RaurusEditableText as="p" class="lead" id="hero-subtitle">
                        This example uses <code>@raurus/vue</code> components
                        with <code>@raurus/browser-vue</code> and
                        <code>@raurus/browser</code> to keep its draft,
                        published content, and images in IndexedDB. No server,
                        auth, or database is required.
                    </RaurusEditableText>
                    <RaurusEditableImage
                        alt="Example cover"
                        class="cover"
                        id="hero-cover"
                        :src="AUTHORED_COVER"
                    />
                    <div class="actions">
                        <RaurusEditableLink
                            class="button"
                            href="https://github.com/0less-sh/raurus"
                            id="hero-link"
                        >
                            Read the Raurus docs
                        </RaurusEditableLink>
                    </div>
                </section>

                <section aria-label="What this example shows" class="cards">
                    <article class="card">
                        <RaurusEditableText as="h2" id="card-one-title">
                            Draft and Publish
                        </RaurusEditableText>
                        <RaurusEditableText as="p" id="card-one-body">
                            Edits autosave to a Draft in this browser. Publish
                            copies that draft to the Published page stored in
                            this browser, matching the server-backed workflow
                            without any network requests.
                        </RaurusEditableText>
                    </article>
                    <article class="card">
                        <RaurusEditableText as="h2" id="card-two-title">
                            Browser storage only
                        </RaurusEditableText>
                        <RaurusEditableText as="p" id="card-two-body">
                            Draft, Published content, and uploaded images live
                            in this browser's IndexedDB. Another browser or
                            cleared site data starts from the authored Vue props
                            again.
                        </RaurusEditableText>
                    </article>
                    <article class="card">
                        <RaurusEditableText as="h2" id="card-three-title">
                            Vue components first
                        </RaurusEditableText>
                        <RaurusEditableText as="p" id="card-three-body">
                            The page is a Vite Vue app using
                            <code>@raurus/vue</code> components and
                            <code>@raurus/browser-vue</code>. No Raurus server
                            is loaded.
                        </RaurusEditableText>
                    </article>
                </section>
            </main>
        </RaurusProvider>

        <footer class="footer">
            <p class="footer-note">
                Demo shortcut: edit controls are always enabled because there is
                no owner session. Browser content is stored in this browser and
                origin.
            </p>
            <button
                class="reset"
                id="reset-browser-content"
                type="button"
                @click="handleClear"
            >
                Clear browser content
            </button>
        </footer>
        <output class="status" :hidden="notice.length === 0">
            {{ notice }}
        </output>
    </div>
</template>

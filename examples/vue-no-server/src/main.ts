import { createApp } from "vue";

import "@raurus/vue/style.css";
import "./style.css";

import App from "./App.vue";

const rootElement = document.querySelector<HTMLDivElement>("#app");
if (rootElement === null) {
    throw new Error("Missing #app element.");
}

createApp(App).mount(rootElement);

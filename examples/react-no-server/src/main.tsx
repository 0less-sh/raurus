import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@raurus/react/style.css";
import "./style.css";

import { App } from "./App";

const rootElement = document.querySelector<HTMLDivElement>("#root");
if (rootElement === null) {
    throw new Error("Missing #root element.");
}

createRoot(rootElement).render(
    <StrictMode>
        <App />
    </StrictMode>
);

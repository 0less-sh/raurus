import { DEFAULT_ICON_SIZE, ICON_PATHS } from "../constants";
import type { RaurusIconName } from "../constants";

export type { RaurusIconName } from "../constants";

export const createIcon = (
    doc: Document,
    name: RaurusIconName,
    size = DEFAULT_ICON_SIZE
): SVGSVGElement => {
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.dataset["raurusIcon"] = name;

    for (const d of ICON_PATHS[name]) {
        const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        svg.append(path);
    }

    return svg;
};

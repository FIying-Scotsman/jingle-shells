import { el } from "./dom.js";

const BULB_SPACING = 30; // px

// Fill strand with bulbs to its width; colours/phase set in CSS via nth-child
export function stringLights(strand) {
  const fill = () => {
    const count = Math.max(4, Math.floor(strand.clientWidth / BULB_SPACING));
    if (strand.childElementCount === count) return;
    strand.replaceChildren(...Array.from({ length: count }, () => el("span", { class: "led" })));
  };
  new ResizeObserver(fill).observe(strand);
}

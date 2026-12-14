// el(tag, props, ...children): props → class | text | on<Event> | attribute; falsy children skipped
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter(Boolean));
  return node;
}

// Tabler webfont glyph
export const icon = (name, cls = "") =>
  el("i", { class: `ti ti-${name} ${cls}`.trim(), "aria-hidden": "true" });

export const pad2 = n => String(n).padStart(2, "0");

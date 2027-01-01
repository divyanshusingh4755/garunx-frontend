const tags = new Set(
  "p div section span h1 h2 h3 h4 h5 h6 strong b em i u s del small sup sub ul ol li br hr blockquote pre code table thead tbody tfoot tr th td caption a img dl dt dd".split(
    " ",
  ),
);
const blocked = new Set(
  "script style iframe frame frameset object embed svg math template form input button textarea select noscript video audio canvas meta link base".split(
    " ",
  ),
);
function safeUrl(value, image) {
  if (!value) return false;
  if (image && /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(value)) return true;
  try {
    return (image ? ["https:", "http:"] : ["https:", "http:", "mailto:", "tel:"]).includes(
      new URL(value, window.location.href).protocol,
    );
  } catch {
    return false;
  }
}
// Match the public document renderer's allowed content; parse in an inert template.
export function safePolicyEditorHtml(content) {
  const template = document.createElement("template");
  template.innerHTML = content || "";
  function walk(parent) {
    for (const node of [...parent.childNodes]) {
      if (node.nodeType === 3) continue;
      if (node.nodeType !== 1) {
        node.remove();
        continue;
      }
      const tag = node.localName.toLowerCase();
      if (blocked.has(tag) || node.namespaceURI !== "http://www.w3.org/1999/xhtml") {
        node.remove();
        continue;
      }
      walk(node);
      if (!tags.has(tag)) {
        node.replaceWith(...node.childNodes);
        continue;
      }
      for (const attr of [...node.attributes]) {
        const k = attr.name,
          v = attr.value;
        const allowed =
          (tag === "a" && k === "href" && safeUrl(v, false)) ||
          (tag === "img" && ((k === "src" && safeUrl(v, true)) || k === "alt")) ||
          (["td", "th"].includes(tag) &&
            ["colspan", "rowspan"].includes(k) &&
            /^\d{1,2}$/.test(v) &&
            Number(v) > 0) ||
          (tag === "ol" && k === "start" && /^-?\d+$/.test(v) && Number.isSafeInteger(Number(v)));
        if (!allowed) node.removeAttribute(k);
      }
      if (tag === "img" && !node.getAttribute("src")) node.remove();
      if (tag === "a" && !node.getAttribute("href")) node.replaceWith(...node.childNodes);
    }
  }
  walk(template.content);
  return template.innerHTML;
}

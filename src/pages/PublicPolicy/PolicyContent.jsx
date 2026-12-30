import React, { useMemo } from "react";

// Render a narrowly allowed subset of editor HTML as React elements, not executable markup.
// A template is inert: images, scripts and embedded documents are not loaded during parsing.
const tags = new Set([
  "p", "div", "section", "span", "h1", "h2", "h3", "h4", "h5", "h6",
  "strong", "b", "em", "i", "u", "s", "del", "small", "sup", "sub",
  "ul", "ol", "li", "br", "hr", "blockquote", "pre", "code",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
  "a", "img", "dl", "dt", "dd",
]);
const blocked = new Set([
  "script", "style", "iframe", "frame", "frameset", "object", "embed", "svg",
  "math", "template", "form", "input", "button", "textarea", "select",
  "noscript", "video", "audio", "canvas", "meta", "link", "base",
]);

function safeUrl(raw, image = false) {
  if (!raw) return undefined;
  if (image && /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(raw)) return raw;
  try {
    const url = new URL(raw, window.location.href);
    const allowed = image ? ["https:", "http:"] : ["https:", "http:", "mailto:", "tel:"];
    return allowed.includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function renderNode(node, key) {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return null;
  const tag = node.localName.toLowerCase();
  if (blocked.has(tag) || node.namespaceURI !== "http://www.w3.org/1999/xhtml") return null;
  const children = Array.from(node.childNodes, (child, i) => renderNode(child, `${key}-${i}`));
  if (!tags.has(tag)) return <React.Fragment key={key}>{children}</React.Fragment>;
  const props = { key };
  if (tag === "a") {
    props.href = safeUrl(node.getAttribute("href"));
    // Only the link destination is trusted after validation; event handlers are never copied.
    if (!props.href) return <React.Fragment key={key}>{children}</React.Fragment>;
    props.rel = "noopener noreferrer";
    if (node.getAttribute("target") === "_blank") props.target = "_blank";
  }
  if (tag === "img") {
    props.src = safeUrl(node.getAttribute("src"), true);
    if (!props.src) return null;
    props.alt = node.getAttribute("alt") || "";
    props.loading = "lazy";
    props.referrerPolicy = "no-referrer";
    return React.createElement(tag, props);
  }
  if (tag === "td" || tag === "th") {
    for (const [attr, prop] of [["colspan", "colSpan"], ["rowspan", "rowSpan"]]) {
      const value = Number(node.getAttribute(attr));
      if (Number.isInteger(value) && value > 0 && value <= 100) props[prop] = value;
    }
  }
  if (tag === "ol") {
    const start = Number(node.getAttribute("start"));
    if (node.hasAttribute("start") && Number.isSafeInteger(start)) props.start = start;
  }
  if (tag === "br" || tag === "hr") return React.createElement(tag, props);
  // The page itself owns the single H1.
  return React.createElement(tag === "h1" ? "h2" : tag, props, children);
}

export default function PolicyContent({ content }) {
  const rendered = useMemo(() => {
    const template = document.createElement("template");
    template.innerHTML = content;
    return {
      plain: !template.content.querySelector("*"),
      nodes: Array.from(template.content.childNodes, (node, i) => renderNode(node, i)),
    };
  }, [content]);
  return <div data-plain-text={rendered.plain || undefined}>{rendered.nodes}</div>;
}

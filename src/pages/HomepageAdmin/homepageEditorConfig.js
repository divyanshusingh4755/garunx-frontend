import defaults from "../Homepage/defaultHomepageContent.json";

const field = (path, label, type = "text", hint = "", options) => ({
  path,
  label,
  type,
  hint,
  options,
});
const text = field;
const group = (title, fields) => ({ title, fields });
const list = (path, title, singular, fields, hint = "") => ({
  path,
  title,
  singular,
  fields,
  hint,
});
const appearance = (key = "imageUrl", alt = "imageAlt", label = "Section image") =>
  group("Image", [
    field(key, label, "image"),
    field(
      alt,
      "Image description (accessibility)",
      "text",
      "Describe the image for visitors using screen readers.",
    ),
  ]);
const heading = (description = true) =>
  group("Section heading", [
    text("eyebrow", "Small heading"),
    text("title", "Main heading", "multiline"),
    text("accent", "Highlighted heading", "multiline"),
    ...(description ? [text("description", "Description", "textarea")] : []),
  ]);
const button = (key, label = "Button") =>
  group(label, [
    text(key + ".label", "Button text"),
    text(key + ".href", "Button destination", "link"),
  ]);
const actionFields = [
  text("action.label", "Button text"),
  text("action.href", "Button destination", "link"),
];
const imageFields = [
  field("imageUrl", "Card image", "image"),
  text("imageAlt", "Image description (accessibility)"),
];
const linkFields = [text("label", "Link text"), text("href", "Link destination", "link")];
const benefitIcons = [
  ["verified", "Verified badge"],
  ["pricing", "Pricing"],
  ["customize", "Customization"],
  ["shield", "Shield"],
  ["clock", "Clock"],
  ["users", "People"],
  ["location", "Location"],
  ["temple", "Temple"],
  ["ritual", "Ritual"],
];
const icon = (opts = benefitIcons) => field("icon", "Icon", "select", "", opts);
const card = [text("title", "Card title"), text("description", "Short description", "textarea")];

export const SECTIONS = [
  {
    key: "header",
    label: "Header & navigation",
    anchor: "home",
    icon: "Menu",
    group: "Page layout",
    description: "Manage the site logo, navigation links and top-right action.",
    groups: [appearance("logoUrl", "logoAlt", "Header logo"), button("action", "Header button")],
    lists: [list("links", "Navigation links", "link", linkFields)],
  },
  {
    key: "hero",
    label: "Hero banner",
    anchor: "home",
    icon: "Image",
    group: "Page layout",
    description:
      "Edit the first section visitors see: headline, image, buttons and trust benefits.",
    groups: [
      group("Main banner", [
        text("eyebrow", "Small heading"),
        text("title", "Main headline", "multiline"),
        text("accent", "Blue highlighted headline", "multiline"),
        text("subtitle", "Final headline line", "multiline"),
        text("description", "Supporting description", "textarea"),
      ]),
      appearance("imageUrl", "imageAlt", "Hero artwork"),
      button("primaryAction", "Primary button"),
      button("secondaryAction", "Secondary button"),
    ],
    lists: [list("benefits", "Trust benefits", "benefit", [text("label", "Benefit text"), icon()])],
  },
  {
    key: "about",
    label: "About Garunx",
    anchor: "about",
    icon: "Info",
    group: "Page layout",
    description: "Tell visitors what Garunx does and update the accompanying photograph.",
    groups: [heading(), appearance()],
  },
  {
    key: "steps",
    label: "Booking process",
    anchor: "how-it-works",
    icon: "ListOrdered",
    group: "Page layout",
    description: "Explain how a visitor books a ritual, in the order each step happens.",
    groups: [heading(false)],
    lists: [
      list("items", "Process steps", "step", [
        text("title", "Step title"),
        text("description", "Step explanation", "textarea"),
      ]),
    ],
  },
  {
    key: "stats",
    label: "Trust statistics",
    anchor: "how-it-works",
    icon: "BarChart3",
    group: "Page layout",
    description: "Manage the four trust cards. Only publish figures you can verify.",
    groups: [],
    lists: [
      list("", "Statistics cards", "statistic", [
        text("value", "Displayed value", "text", "For example, 500+"),
        text("title", "Metric name"),
        text("description", "Supporting text", "textarea"),
        icon(),
      ]),
    ],
  },
  {
    key: "download",
    label: "Download app",
    anchor: "download",
    icon: "Smartphone",
    group: "Page layout",
    description: "Update the app promotion, store links and mobile artwork.",
    groups: [heading(), appearance()],
    lists: [
      list("stores", "App store buttons", "store", [
        text("label", "Store name"),
        text("caption", "Small caption"),
        text("href", "Store URL", "link"),
      ]),
    ],
  },
  {
    key: "services",
    label: "Single services",
    anchor: "services",
    icon: "Flower2",
    group: "Services & enquiries",
    description: "Choose existing services to show on the homepage, and edit the section heading.",
    curated: { collection: "featured", key: "serviceIds", plural: "services", singular: "service" },
    groups: [heading(false), group("Services label", [text("subheading", "Carousel heading")])],
    lists: [
      list("items", "Fallback service cards", "service card", [
        ...card,
        ...imageFields,
        ...actionFields,
      ]),
    ],
  },
  {
    key: "featured",
    label: "Featured packages",
    anchor: "featured-packages",
    icon: "Package",
    group: "Services & enquiries",
    description: "Choose packages and arrange their order in the featured package slider.",
    curated: { collection: "featured", key: "packageIds", plural: "packages", singular: "package" },
    groups: [group("Section heading", [text("eyebrow", "Package section label")])],
    lists: [
      list("items", "Fallback package cards", "package card", [
        ...card,
        field("highlights", "Included highlights", "lines", "One feature on each line."),
        ...imageFields,
        ...actionFields,
      ]),
    ],
  },
  {
    key: "locations",
    label: "Sacred cities",
    anchor: "locations",
    icon: "MapPin",
    group: "Services & enquiries",
    description: "Choose pilgrimage cities and edit the map, ritual tags and visitor actions.",
    curated: { collection: "cities", key: "items", plural: "cities", singular: "city" },
    groups: [heading(), appearance("mapImageUrl", "mapImageAlt", "Map image")],
    lists: [
      list("items", "Fallback city cards", "city card", [
        ...card,
        field("tags", "Ritual and place tags", "lines", "One tag per line."),
        ...imageFields,
        ...actionFields,
      ]),
    ],
  },
  {
    key: "package",
    label: "Custom package form",
    anchor: "package",
    icon: "ClipboardList",
    group: "Services & enquiries",
    description: "Manage the enquiry section copy, contact-form labels and confirmation text.",
    groups: [
      heading(),
      group("Package benefit", [text("benefit", "Benefit text")]),
      group("Contact form", [
        text("contactEyebrow", "Small form heading"),
        text("formTitle", "Form heading"),
        text("fields.firstName", "First name label"),
        text("fields.lastName", "Last name label"),
        text("fields.email", "Email label"),
        text("fields.details", "Message label"),
        text("submitLabel", "Submit button text"),
        text("submittingLabel", "Submitting button text"),
        text("successMessage", "Successful submission message", "textarea"),
      ]),
      group("Legacy form labels", [
        text("fields.name", "Full name label"),
        text("fields.phone", "Phone label"),
      ]),
    ],
  },
  {
    key: "familyTree",
    label: "Family tree",
    anchor: "family-tree",
    icon: "Network",
    group: "Community & help",
    description: "Promote the Family Tree feature with a description, artwork and Connect button.",
    groups: [heading(), appearance(), button("action", "Connect button")],
  },
  {
    key: "testimonials",
    label: "Testimonials",
    anchor: "testimonials",
    icon: "MessageSquareQuote",
    group: "Community & help",
    description: "Select published, approved reviews and update the testimonial heading.",
    curated: { collection: "social", key: "reviewIds", plural: "reviews", singular: "review" },
    groups: [heading()],
    lists: [
      list(
        "items",
        "Fallback testimonials",
        "testimonial",
        [
          text("quote", "Review text", "textarea"),
          text("name", "Display name"),
          text("detail", "Supporting detail"),
          field("rating", "Rating", "rating"),
          ...imageFields,
        ],
        "Use only approved, genuine testimonials and consented display information. A rating of 0 hides the stars.",
      ),
    ],
  },
  {
    key: "faq",
    label: "Frequently asked questions",
    anchor: "faq",
    icon: "CircleHelp",
    group: "Community & help",
    description:
      "Choose the questions that appear in the homepage accordion, and edit its heading and artwork.",
    curated: { collection: "social", key: "faqIds", plural: "FAQs", singular: "FAQ" },
    groups: [heading(), appearance()],
    lists: [
      list("items", "Fallback questions", "question", [
        text("question", "Question", "multiline"),
        text("answer", "Answer", "textarea"),
      ]),
    ],
  },
  {
    key: "footer",
    label: "Footer & legal links",
    anchor: "footer",
    icon: "PanelBottom",
    group: "Community & help",
    description:
      "Edit the footer logo, tagline, navigation and copyright. Privacy, Terms and Refund links always open the public policy pages; manage their content in Policy Management.",
    groups: [
      appearance("logoUrl", "logoAlt", "Footer logo"),
      group("Footer text", [text("tagline", "Tagline"), text("copyright", "Copyright notice")]),
    ],
    lists: [
      list("links", "Footer navigation", "link", linkFields),
      list("legalLinks", "Legal links", "legal link", linkFields),
    ],
  },
];

export const getAt = (source, path) =>
  path ? path.split(".").reduce((obj, key) => obj?.[key], source) : source;
export function setAt(source, path, value) {
  const keys = typeof path === "string" ? (path ? path.split(".") : []) : path;
  if (!keys.length) return value;
  const [key, ...rest] = keys;
  const clone = Array.isArray(source) ? [...source] : { ...source };
  clone[key] = setAt(source?.[key], rest, value);
  return clone;
}
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const clone = (value) => JSON.parse(JSON.stringify(value));
function blank(template) {
  if (Array.isArray(template)) return [];
  if (typeof template === "number") return 0;
  if (typeof template === "boolean") return false;
  if (typeof template === "object" && template)
    return Object.fromEntries(Object.entries(template).map(([k, v]) => [k, blank(v)]));
  return "";
}
export function blankItem(section, path) {
  const item = blank(getAt(defaults[section], path)[0]);
  if (item && Object.hasOwn(item, "icon")) item.icon = section === "stats" ? "shield" : "verified";
  return item;
}
export function itemLabel(item, singular) {
  return typeof item === "string"
    ? item || "New " + singular
    : item?.title || item?.label || item?.question || item?.name || "New " + singular;
}
export const DESTINATIONS = [
  ["#home", "Home / hero"],
  ["#about", "About Garunx"],
  ["#how-it-works", "Booking process"],
  ["#download", "Download app"],
  ["#services", "Single services"],
  ["#featured-packages", "Featured packages"],
  ["#locations", "Sacred cities"],
  ["#package", "Contact / custom package"],
  ["#family-tree", "Family tree"],
  ["#testimonials", "Testimonials"],
  ["#faq", "Frequently asked questions"],
  ["#footer", "Footer and legal links"],
];
export { defaults };

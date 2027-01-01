import catalogue from "./templateCatalogue.mjs";

export const NOTIFICATION_TYPES = ["BOOKING", "PAYMENT", "QUERY", "REVIEW", "SYSTEM", "PROMOTIONAL", "APP_UPDATE", "NEW_FEATURE"];
export const ANNOUNCEMENT_TYPES = ["SYSTEM", "PROMOTIONAL", "APP_UPDATE", "NEW_FEATURE"];
const optionalOnly = ANNOUNCEMENT_TYPES.filter(t => t !== "SYSTEM");
export const AUDIENCES = { USER: "All active customers", COORDINATOR: "All active coordinators", ADMIN: "All active administrators", ALL: "All active accounts (all roles)" };
export const templateFields = ["title", "message", "emailSubject", "emailBody", "pushTitle", "pushMessage"];
export const knownTemplate = code => Object.hasOwn(catalogue, String(code ?? "").trim().toUpperCase()) ? catalogue[String(code).trim().toUpperCase()] : null;
export function templateVariables(values) {
  return [...new Set(values.flatMap(v => [...String(v ?? "").matchAll(/{{\s*([^{}]+?)\s*}}/g)].map(m => m[1].trim())))];
}
export function preferenceModes(category) {
  return category === "SYSTEM" ? ["REQUIRED"] : optionalOnly.includes(category) ? ["OPTIONAL"] : ["OPTIONAL", "REQUIRED"];
}
export function normalizeTemplate(form) {
  return {
    code: String(form.code ?? "").trim().toUpperCase(),
    type: form.type, category: form.category, preferenceMode: form.preferenceMode,
    ...Object.fromEntries(templateFields.map(field => [field, String(form[field] ?? "").trim()])),
    isActive: form.isActive === true,
  };
}
export function templateErrors(form) {
  const t = normalizeTemplate(form);
  const errors = [];
  if (!t.code || t.code.length > 100) errors.push("Template code is required (maximum 100 characters).");
  if (!NOTIFICATION_TYPES.includes(t.type)) errors.push("Select a valid notification type.");
  if (!NOTIFICATION_TYPES.includes(t.category)) errors.push("Select a valid category.");
  if (optionalOnly.includes(t.type) && t.category !== t.type) errors.push("Marketing type must match its category.");
  if (!preferenceModes(t.category).includes(t.preferenceMode)) errors.push("Preference mode is invalid for this category.");
  const limits = { title: 200, message: 2000, emailSubject: 200, pushTitle: 200, pushMessage: 2000 };
  for (const field of ["title", "message"]) if (!t[field]) errors.push(field + " is required.");
  for (const [field, max] of Object.entries(limits)) if (t[field].length > max) errors.push(field + " cannot exceed " + max + " characters.");
  if (Boolean(t.pushTitle) !== Boolean(t.pushMessage)) errors.push("Supply both push title and message, or leave both blank.");
  if (Boolean(t.emailSubject) !== Boolean(t.emailBody)) errors.push("Supply both email subject and body, or leave both blank.");
  const expected = knownTemplate(t.code);
  if (expected) {
    if (["type", "category", "preferenceMode"].some(f => t[f] !== expected[f]))
      errors.push("Event template policy must match the catalogue: " + [expected.type, expected.category, expected.preferenceMode].join(" / ") + ".");
    for (const field of expected.requiredFields) if (!t[field]) errors.push("Catalogue field required: " + field + ".");
    const unknown = templateVariables(templateFields.map(f => t[f])).filter(v => !expected.variables.includes(v));
    if (unknown.length) errors.push("Unknown event variables: " + unknown.join(", ") + ".");
  }
  return errors;
}
export function broadcastError({ title, message, type, audience }) {
  if (!Object.hasOwn(AUDIENCES, audience)) return "Choose a recipient audience.";
  if (!ANNOUNCEMENT_TYPES.includes(type)) return "Choose an announcement type.";
  if (!title?.trim() || !message?.trim()) return "Enter a title and message.";
  if (title.trim().length > 200 || message.trim().length > 2000) return "The title or message is too long.";
  if (/{{|}}/.test(title + message)) return "Broadcasts cannot contain unresolved event variables.";
  return "";
}
export function canBroadcastTemplate(row) {
  return row.isActive === true && !knownTemplate(row.code) && row.type === row.category &&
    ANNOUNCEMENT_TYPES.includes(row.type) && !templateErrors(row).length &&
    !broadcastError({ title: row.pushTitle || row.title, message: row.pushMessage || row.message, type: row.type, audience: "USER" });
}

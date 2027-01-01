export const textFields = [
  "fullName",
  "nativeVillage",
  "state",
  "district",
  "designatedPandit",
  "notes",
  "profileImage",
];
export const casteOptions = ["SC", "ST", "OBC", "GENERAL"];
export const gotraOptions = [
  "Bharadvaja",
  "Kashyapa",
  "Vashistha",
  "Vishvamitra",
  "Gautama",
  "Atri",
  "Jamadagni",
  "Agastya",
];
export const genderOptions = ["Male", "Female", "Other"];
export const dateInput = (v) =>
  v && !Number.isNaN(new Date(v).getTime()) ? new Date(v).toISOString().slice(0, 10) : "";
export function memberDraft(m = {}) {
  return {
    ...Object.fromEntries(textFields.map((k) => [k, m[k] ?? ""])),
    relation: m.relation ?? "",
    gender: m.gender ?? "",
    caste: m.caste ?? "",
    gotra: m.gotra ?? "",
    lifeStatus: m.lifeStatus ?? "ALIVE",
    dob: dateInput(m.dob),
    dateOfDeath: dateInput(m.dateOfDeath),
    visitors: (m.visitors || []).join("\n"),
    relatedToMemberId: "",
    relationshipToMember: "",
  };
}
export function memberPayload(op, draft, previous = {}, pendingImage = false) {
  const f = { ...draft };
  const before = memberDraft(previous);
  for (const k of textFields) f[k] = String(f[k] ?? "").trim();
  if (f.fullName.length < 2 || f.fullName.length > 120)
    throw new Error("Enter a full name of 2–120 characters.");
  if (f.dob && new Date(f.dob) > new Date())
    throw new Error("Date of birth cannot be in the future.");
  if (f.lifeStatus === "ALIVE") f.dateOfDeath = "";
  if (f.lifeStatus === "DECEASED" && !f.dateOfDeath)
    throw new Error("Date of death is required for a deceased member.");
  if (f.dob && f.dateOfDeath && f.dateOfDeath < f.dob)
    throw new Error("Date of death cannot be before date of birth.");
  const visitors = String(f.visitors ?? "")
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (visitors.length > 100 || visitors.some((x) => x.length > 120))
    throw new Error("Enter at most 100 visitor names (120 characters each).");
  const body = {};
  for (const k of [...textFields, "gender", "dob", "lifeStatus", "dateOfDeath", "caste", "gotra"]) {
    if (op === "edit" && f[k] === before[k]) continue;
    if (op === "add" && !f[k]) continue;
    if (k === "gender" && !f[k])
      throw new Error("Gender cannot be cleared through the current API.");
    body[k] =
      !f[k] && ["dob", "dateOfDeath", "caste", "gotra", "profileImage"].includes(k) ? null : f[k];
  }
  if (
    op === "add"
      ? visitors.length
      : JSON.stringify(visitors) !== JSON.stringify(previous.visitors || [])
  )
    body.visitors = visitors;
  if (op === "add") {
    if (!f.relation) throw new Error("Select a relation.");
    body.relation = f.relation;
    if (Boolean(f.relatedToMemberId) !== Boolean(f.relationshipToMember))
      throw new Error("Select both the related member and relationship.");
    if (f.relatedToMemberId) {
      body.relatedToMemberId = f.relatedToMemberId;
      body.relationshipToMember = f.relationshipToMember;
    }
  }
  if (op === "edit" && !pendingImage && !Object.keys(body).length)
    throw new Error("No changes to save.");
  return body;
}

export function validateMemberImage(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPEG, PNG or WebP image.");
  if (file.size <= 0 || file.size > 5 * 1024 * 1024)
    throw new Error("Image must be between 1 byte and 5 MB.");
}

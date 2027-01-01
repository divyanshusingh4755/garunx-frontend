export const POLICY_STATES = ["DRAFT", "REVIEWED", "PUBLISHED", "ARCHIVED"];
export const policyId = (p) => p?._id?.$oid || p?._id;
export const editable = (p) =>
  ["DRAFT", "REVIEWED"].includes(p?.lifecycleStatus) &&
  Number.isSafeInteger(p.revision) &&
  p.revision >= 0 &&
  p.isActive === false;
export const reviewable = (p) => editable(p) && p.lifecycleStatus === "DRAFT";
export const publishable = (p) =>
  editable(p) && p.lifecycleStatus === "REVIEWED" && Boolean(p.reviewedAt && p.reviewedBy);
export const sameVersion = (a, b) =>
  Boolean(
    a &&
    b &&
    policyId(a) === policyId(b) &&
    [
      "type",
      "userType",
      "version",
      "revision",
      "lifecycleStatus",
      "isActive",
      "title",
      "content",
      "updatedAt",
      "reviewedAt",
      "reviewedBy",
    ].every((k) => a[k] === b[k]),
  );
export const publishedMatches = (p, live) =>
  p?.lifecycleStatus === "PUBLISHED" &&
  policyId(p) === policyId(live) &&
  ["type", "userType", "version", "title", "content"].every((k) => p[k] === live[k]);
export function conflict(
  message = "This version has changed. Return to the list and reopen the latest version before continuing.",
) {
  const error = new Error(message);
  error.code = "POLICY_CONFLICT";
  return error;
}
export const isConflict = (e) => e?.code === "POLICY_CONFLICT" || e?.response?.status === 409;
export async function getPolicyGroup(fetchPage, filters = {}) {
  const rows = [],
    ids = new Set();
  let totalPages;
  for (let page = 1; page <= (totalPages ?? 1); page++) {
    const response = await fetchPage({ ...filters, page, limit: 100 });
    if (
      response?.success !== true ||
      !Array.isArray(response.data) ||
      !Number.isSafeInteger(response.totalPages) ||
      response.totalPages < 0 ||
      response.totalPages > 1000 ||
      (totalPages !== undefined && response.totalPages !== totalPages)
    )
      throw new Error("Policy list changed or is invalid. Please refresh.");
    totalPages = response.totalPages;
    for (const row of response.data) {
      if (!policyId(row) || ids.has(policyId(row)))
        throw new Error("Policy list changed. Please refresh.");
      ids.add(policyId(row));
      rows.push(row);
    }
  }
  return rows;
}
export async function checkLatest(fetchPage, snapshot, eligibility) {
  if (!eligibility(snapshot))
    throw conflict("This policy version is not eligible for that action.");
  const group = await getPolicyGroup(fetchPage, {
    type: snapshot.type,
    userType: snapshot.userType,
  });
  const current = group.find((p) => policyId(p) === policyId(snapshot));
  if (!sameVersion(snapshot, current) || !eligibility(current)) throw conflict();
  return { current, group };
}

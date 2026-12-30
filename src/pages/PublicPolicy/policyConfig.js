// The public website serves customer policies only; coordinator policies stay separate.
export const PUBLIC_POLICIES = [
  { type: "PRIVACY", label: "Privacy Policy", href: "/privacy-policy" },
  { type: "TERMS", label: "Terms & Conditions", href: "/terms-and-conditions" },
  { type: "REFUND", label: "Refund Policy", href: "/refund-policy" },
];

const normalize = (value) => String(value || "").toLowerCase().replace(/[^a-z]/g, "");
const labels = {
  privacy: "PRIVACY", privacypolicy: "PRIVACY",
  terms: "TERMS", termsconditions: "TERMS", termsandconditions: "TERMS",
  refund: "REFUND", refundpolicy: "REFUND",
};

// Older saved homepage content may have empty URLs or no refund link.
// Maintain all three mandatory links while preserving additional custom links.
export function withPublicPolicyLinks(links = []) {
  const seen = new Set();
  const result = [];
  for (const link of links) {
    const type = labels[normalize(link.label)] ||
      PUBLIC_POLICIES.find((policy) => policy.href === link.href)?.type;
    if (!type) {
      result.push(link);
      continue;
    }
    if (seen.has(type)) continue;
    seen.add(type);
    result.push({ ...link, href: PUBLIC_POLICIES.find((policy) => policy.type === type).href });
  }
  for (const policy of PUBLIC_POLICIES) {
    if (!seen.has(policy.type)) result.push({ label: policy.label, href: policy.href });
  }
  return result;
}

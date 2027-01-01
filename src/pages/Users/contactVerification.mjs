// Match backend verifiedContacts.ts: legacy registration OTP is not proof of
// ownership of either current contact. Indian phone aliases are equivalent.
export function normalizeIndianPhone(value) {
  return typeof value === "string"
    ? /^(?:\+91|91)?([6-9]\d{9})$/.exec(value.trim())?.[1] ?? null
    : null;
}

export function contactVerification(user = {}) {
  const email = typeof user.email === "string" && user.email.trim();
  const phone = normalizeIndianPhone(user.phoneNumber);
  const verified = normalizeIndianPhone(user.verifiedPhoneNumber);
  const emailVerified = Boolean(email && user.isEmailVerified === true);
  const phoneVerified = Boolean(phone && verified && phone === verified);
  return {
    emailStatus: !email ? "Not provided" : emailVerified ? "Verified" : "Not verified",
    phoneStatus: !user.phoneNumber?.trim?.() ? "Not provided" : phoneVerified ? "Verified" : "Not verified",
    fullyVerified: emailVerified && phoneVerified,
  };
}

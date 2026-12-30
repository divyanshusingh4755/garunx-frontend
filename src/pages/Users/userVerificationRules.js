export function verificationRules(user, type, statusOverride) {
  const bank = type === "bank";
  const doc = (bank ? user.bankDocumentVerification : user.documentVerification) || {};
  const status = statusOverride || doc.status;
  const present = (v) => typeof v === "string" && Boolean(v.trim());
  const submitted = bank
    ? [doc.bankPassbook, doc.accountNumber, doc.accountName, doc.bankName, doc.ifscCode].some(
        present,
      )
    : [doc.aadharCard, doc.panCard].some(present);
  const complete = bank
    ? [doc.bankPassbook, doc.accountNumber, doc.accountName, doc.bankName, doc.ifscCode].every(
        present,
      )
    : submitted;
  const eligible =
    ["USER", "COORDINATOR"].includes(user.role) && user.isActive === true && status !== "APPROVED";
  return {
    approve: eligible && complete,
    reject: eligible && submitted && status !== "REJECTED",
    message: !user.isActive
      ? "Account is inactive."
      : status === "APPROVED"
        ? "Already approved."
        : !complete
          ? "Required verification details have not been submitted."
          : "",
  };
}

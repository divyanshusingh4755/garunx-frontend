import { usePermission } from "../../hooks/usePermission";
import { isValidElement, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, XCircle, Landmark, FileCheck } from "lucide-react";
import { verifyBankDocument, verifyUserDocuments } from "../../services/userServices";
import styles from "./userDetail.module.css";
import agentStyles from "./agentDetail.module.css";
import { contactVerification } from "./contactVerification.mjs";
import { verificationRules } from "./userVerificationRules";

const value = (v) => (v == null || v === "" ? "N/A" : String(v));
const yesNo = (v) => (typeof v === "boolean" ? (v ? "Yes" : "No") : "N/A");
const date = (v) =>
  v && !Number.isNaN(new Date(v).getTime()) ? new Date(v).toLocaleDateString("en-GB") : "N/A";
const safeUrl = (v) => (typeof v === "string" && /^https?:\/\//i.test(v) ? v : null);
function Fields({ rows }) {
  return (
    <div className={styles.profileGrid}>
      {rows.map(([label, val]) => (
        <div className={styles.field} key={label}>
          <label>{label}</label>

          <span>{isValidElement(val) ? val : value(val)}</span>
        </div>
      ))}
    </div>
  );
}
function Document({ url, label }) {
  const href = safeUrl(url);
  return (
    <div className={agentStyles.docCard}>
      <p>{label}</p>
      {href ? (
        <>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={agentStyles.imageBox}
            style={{ display: "block" }}
          >
            <img src={href} alt={label} />
          </a>
          <a href={href} target="_blank" rel="noopener noreferrer">
            View document
          </a>
        </>
      ) : (
        <p>Not uploaded</p>
      )}
    </div>
  );
}
export default function UserProfileDetails({ id, user, extraRows = [] }) {
  const { canAccess } = usePermission();

  const verificationCapability =
    user.role === "COORDINATOR"
      ? "coordinator.verify_documents"
      : user.role === "USER"
        ? "user.verify_documents"
        : null;

  const canVerify = verificationCapability !== null && canAccess(verificationCapability);
  const client = useQueryClient();
  const [rejectType, setRejectType] = useState(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState({});
  const contacts = contactVerification(user);
  const bank = user.bankDocumentVerification || {};
  const identity = user.documentVerification || {};
  const mutation = useMutation({
    mutationFn: async (payload) => {
      if (!canVerify) throw new Error("Access denied");
      const result = await (payload.type === "bank"
        ? verifyBankDocument(payload)
        : verifyUserDocuments(payload));
      if (result?.success !== true) throw new Error(result?.message || "Verification failed");
      return result;
    },
    onSuccess: async (_, payload) => {
      setUpdated((prev) => ({
        ...prev,
        [payload.type]: {
          status: payload.status,
          rejectionReason: payload.rejectionReason || null,
        },
      }));
      setRejectType(null);
      setReason("");
      setError("");
      await client.invalidateQueries({ queryKey: ["user", id] });
      setUpdated({});
    },
    onError: (err) => setError(err.response?.data?.message || err.message || "Verification failed"),
  });
  const submit = (type, status) => {
    if (!canVerify || mutation.isPending) return;
    const rules = verificationRules(user, type, updated[type]?.status);
    if (status === "APPROVED" ? !rules.approve : !rules.reject) return;
    const trimmed = reason.trim();
    if (status === "REJECTED" && (trimmed.length < 3 || trimmed.length > 500)) return;
    if (
      status === "APPROVED" &&
      !window.confirm(`Approve ${type === "bank" ? "bank details" : "identity documents"}?`)
    )
      return;
    setError("");
    mutation.mutate({
      userId: id,
      type,
      status,
      ...(status === "REJECTED" ? { rejectionReason: trimmed } : {}),
    });
  };
  const actions = (type) => {
    if (!canVerify) return null;
    const rules = verificationRules(user, type, updated[type]?.status);
    const label = type === "bank" ? "Bank" : "KYC";
    return (
      <>
        <div className={agentStyles.adminActionBtns}>
          <button
            type="button"
            className={agentStyles.approveBtn}
            disabled={!rules.approve || mutation.isPending}
            onClick={() => submit(type, "APPROVED")}
          >
            <CheckCircle size={14} /> Approve {label}
          </button>
          <button
            type="button"
            className={agentStyles.rejectBtn}
            disabled={!rules.reject || mutation.isPending}
            onClick={() => {
              setRejectType(type);
              setReason("");
              setError("");
            }}
          >
            <XCircle size={14} /> Reject {label}
          </button>
        </div>
        {rules.message && <p className={styles.verificationHint}>{rules.message}</p>}
      </>
    );
  };
  return (
    <>
      <section className={styles.infoSection}>
        <h3 className={styles.profileHeading}>Personal Details</h3>
        {safeUrl(user.profileImage) && (
          <img className={styles.familyImage} src={user.profileImage} alt="User profile" />
        )}
        <Fields
          rows={[
            ["Full Name", user.fullName],
            ["User Reference", user.userReference || user.userId],
            ["User ID", id],
            ["Email", user.email],
            ["Phone", user.phoneNumber],
            ["Date of Birth", date(user.dob)],
            ["Gender", user.gender],
            ["Caste", user.caste],
            ["Gotra", user.gotra],
            ["Referral Code", user.referralCode],
            ["Referred By", user.referredBy],
            [
              "Account Status",
              user.isActive === true ? "Active" : user.isActive === false ? "Inactive" : "N/A",
            ],
            ["Profile Complete", yesNo(user.isComplete)],
            ["Registration OTP Verified", yesNo(user.isOtpVerified)],
            ["Email Verification", contacts.emailStatus],
            ["Mobile Verification", contacts.phoneStatus],
            ["Both Contacts Verified", contacts.fullyVerified ? "Yes" : "No"],
            ["Identity Verified", yesNo(user.isDocumentVerified)],
            ["Created On", date(user.createdAt)],
            ["Updated On", date(user.updatedAt)],
            ...extraRows,
          ]}
        />
      </section>
      <section className={agentStyles.sectionCard}>
        <div className={agentStyles.sectionHeader}>
          <h3>
            <FileCheck size={18} /> Identity Verification (KYC)
          </h3>
        </div>
        <div className={agentStyles.sectionBody}>
          <Fields
            rows={[
              [
                "Verification Status",
                updated.document?.status || identity.status || "Not submitted",
              ],
              [
                "Rejection Reason",
                updated.document ? updated.document.rejectionReason : identity.rejectionReason,
              ],
            ]}
          />
          <div className={styles.documentGrid}>
            <Document url={identity.aadharCard} label="Aadhaar Card" />
            <Document url={identity.panCard} label="PAN Card" />
          </div>
          {actions("document")}
        </div>
      </section>
      <section className={agentStyles.sectionCard}>
        <div className={agentStyles.sectionHeader}>
          <h3>
            <Landmark size={18} /> Bank Account Details
          </h3>
        </div>
        <div className={agentStyles.sectionBody}>
          <Fields
            rows={[
              ["Bank Name", bank.bankName],
              ["Account Number", bank.accountNumber],
              ["IFSC Code", bank.ifscCode],
              ["Account Holder", bank.accountName],
              ["Verification Status", updated.bank?.status || bank.status || "Not submitted"],
              [
                "Rejection Reason",
                updated.bank ? updated.bank.rejectionReason : bank.rejectionReason,
              ],
            ]}
          />
          <div className={styles.documentGrid}>
            <Document url={bank.bankPassbook} label="Passbook / Cancelled Cheque" />
          </div>
          {actions("bank")}
        </div>
      </section>
      {error && !rejectType && (
        <p role="alert" className={styles.verificationError}>
          {error}
        </p>
      )}
      {canVerify && rejectType && (
        <div className={styles.verificationOverlay}>
          <form
            className={styles.verificationDialog}
            role="dialog"
            aria-modal="true"
            aria-label="Reject verification"
            onSubmit={(e) => {
              e.preventDefault();
              submit(rejectType, "REJECTED");
            }}
          >
            <h3>Reject {rejectType === "bank" ? "Bank Details" : "KYC"}</h3>
            <label htmlFor="user-rejection-reason">Reason for rejection</label>
            <textarea
              id="user-rejection-reason"
              autoFocus
              required
              minLength={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={mutation.isPending}
            />
            {error && (
              <p role="alert" className={styles.verificationError}>
                {error}
              </p>
            )}
            <div className={agentStyles.adminActionBtns}>
              <button
                type="button"
                className={agentStyles.approveBtn}
                disabled={mutation.isPending}
                onClick={() => {
                  setRejectType(null);
                  setError("");
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={agentStyles.rejectBtn}
                disabled={mutation.isPending || reason.trim().length < 3}
              >
                {mutation.isPending ? "Submitting..." : "Confirm Rejection"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

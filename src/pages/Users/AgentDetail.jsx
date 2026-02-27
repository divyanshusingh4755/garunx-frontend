import React, { useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getUserById,
  deactivateUser,
  verifyUserDocuments,
} from "../../services/userServices";
import {
  SquarePen,
  ChevronUp,
  ChevronDown,
  Loader2,
  UserCheck,
  Eye,
  Landmark,
  FileCheck,
  CheckCircle,
  XCircle,
  AlertCircle,
  X,
} from "lucide-react";
import styles from "./agentDetail.module.css";

const AgentDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const isCoordinatorPath = location.pathname.includes("coordinators");

  // --- States ---
  const [activeTab, setActiveTab] = useState("Details");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [openSections, setOpenSections] = useState({
    personal: true,
    bank: true,
    kyc: true,
  });

  // --- Fetch Data ---
  const {
    data: apiResponse,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["user", id],
    queryFn: () => getUserById(id),
    enabled: !!id,
  });

  const userData = apiResponse?.data || apiResponse;

  // --- Mutations ---
  const statusMutation = useMutation({
    mutationFn: () => deactivateUser(id, userData?.isActive),
    onSuccess: () => {
      queryClient.invalidateQueries(["user", id]);
      alert("Account status updated!");
    },
  });

  const verifyMutation = useMutation({
    mutationFn: (payload) => verifyUserDocuments(payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["user", id]);
      setShowRejectModal(false);
      setRejectionReason("");
      alert("Status updated successfully!");
    },
  });

  // --- Handlers ---
  const handleApproveKYC = () => {
    // Single point for KYC approval
    verifyMutation.mutate({ userId: id, type: "document", status: "APPROVED" });
  };

  const handleRejectSubmit = () => {
    if (!rejectionReason.trim()) return alert("Please enter a reason");
    verifyMutation.mutate({
      userId: id,
      type: "document",
      status: "REJECTED",
      rejectionReason,
    });
  };

  if (isLoading)
    return (
      <div className={styles.centerBox}>
        <Loader2 className={styles.spin} size={40} />
      </div>
    );
  if (isError)
    return (
      <div className={styles.centerBox}>
        <AlertCircle size={40} color="red" />
        <p>User not found!</p>
      </div>
    );

  const labelType = isCoordinatorPath ? "Coordinator" : "Agent";

  return (
    <div className={styles.container}>
      {/* Header Actions */}
      <div className={styles.header}>
        <div className={styles.breadcrumb}>
          <span className={styles.backLink} onClick={() => navigate(-1)}>
            Back
          </span>{" "}
          / <strong>{labelType} Detail</strong>
        </div>
        <div className={styles.headerActions}>
          <h1 className={styles.pageTitle}>{labelType} Detail</h1>
          <div className={styles.adminActionBtns}>
            <button
              className={
                userData?.isActive ? styles.rejectBtn : styles.approveBtn
              }
              onClick={() => statusMutation.mutate()}
            >
              {userData?.isActive ? (
                <XCircle size={18} />
              ) : (
                <CheckCircle size={18} />
              )}
              {userData?.isActive ? "Deactivate" : "Activate"}
            </button>
            {/* Header Approve/Reject for KYC */}
            <button
              className={styles.approveBtn}
              style={{ background: "#0176d3" }}
              onClick={handleApproveKYC}
            >
              <CheckCircle size={18} /> Approve KYC
            </button>
            <button
              className={styles.rejectBtn}
              onClick={() => setShowRejectModal(true)}
            >
              <XCircle size={18} /> Reject KYC
            </button>
          </div>
        </div>
      </div>

      {/* Summary Card */}
      <div className={styles.summaryCard}>
        <div className={styles.profileCircle}>
          {userData?.profileImage ? (
            <img src={userData.profileImage} alt="Profile" />
          ) : (
            <UserCheck size={30} color="#fff" />
          )}
        </div>
        <div className={styles.summaryInfo}>
          <h2>{userData?.fullName || "N/A"}</h2>
          <p>
            {labelType} ID: <strong>{userData?._id}</strong>
          </p>
          <p>
            Status:{" "}
            <span
              className={
                userData?.isActive ? styles.statusActive : styles.statusInactive
              }
            >
              {userData?.isActive ? "Active" : "Inactive"}
            </span>
          </p>
        </div>
      </div>

      {/* Tabs - setActiveTab now used */}
      <div className={styles.tabs}>
        <button
          className={activeTab === "Details" ? styles.tabActive : styles.tab}
          onClick={() => setActiveTab("Details")}
        >
          Details
        </button>
        <button
          className={activeTab === "Related" ? styles.tabActive : styles.tab}
          onClick={() => setActiveTab("Related")}
        >
          Related
        </button>
      </div>

      <div className={styles.mainContent}>
        {activeTab === "Details" ? (
          <>
            {/* 1. Personal Details */}
            <div className={styles.infoSection}>
              <div className={styles.detailsGrid}>
                <div className={styles.column}>
                  <div className={styles.field}>
                    <label>Full Name</label>
                    <div className={styles.editableField}>
                      <span>{userData?.fullName}</span>
                      <SquarePen size={14} />
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label>Email</label>
                    <div className={styles.editableField}>
                      <span>{userData?.email}</span>
                      <SquarePen size={14} />
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label>Phone</label>
                    <div className={styles.editableField}>
                      <span>{userData?.phoneNumber}</span>
                      <SquarePen size={14} />
                    </div>
                  </div>
                </div>
                <div className={styles.column}>
                  <div className={styles.field}>
                    <label>DOB</label>
                    <span>
                      {userData?.dob
                        ? new Date(userData.dob).toLocaleDateString()
                        : "N/A"}
                    </span>
                  </div>
                  <div className={styles.field}>
                    <label>Gender / Caste</label>
                    <span>
                      {userData?.gender} / {userData?.caste}
                    </span>
                  </div>
                  <div className={styles.field}>
                    <label>Referral</label>
                    <span>{userData?.referralCode}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. KYC Section */}
            <div className={styles.sectionCard}>
              <div
                className={styles.sectionHeader}
                onClick={() => setOpenSections((p) => ({ ...p, kyc: !p.kyc }))}
              >
                <h3>
                  <FileCheck size={18} /> Identity Verification (KYC)
                </h3>
                {openSections.kyc ? (
                  <ChevronUp size={20} />
                ) : (
                  <ChevronDown size={20} />
                )}
              </div>
              {openSections.kyc && (
                <div className={styles.kycGrid}>
                  <div className={styles.docCard}>
                    <p>Aadhar Card</p>
                    <div className={styles.imageBox}>
                      <img
                        src={userData?.documentVerification?.aadharCard}
                        alt="Aadhar"
                      />
                      <div
                        className={styles.imageOverlay}
                        onClick={() =>
                          window.open(
                            userData?.documentVerification?.aadharCard,
                          )
                        }
                      >
                        <Eye size={20} />
                      </div>
                    </div>
                  </div>
                  <div className={styles.docCard}>
                    <p>PAN Card</p>
                    <div className={styles.imageBox}>
                      <img
                        src={userData?.documentVerification?.panCard}
                        alt="PAN"
                      />
                      <div
                        className={styles.imageOverlay}
                        onClick={() =>
                          window.open(userData?.documentVerification?.panCard)
                        }
                      >
                        <Eye size={20} />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Bank Section */}
            <div className={styles.sectionCard}>
              <div
                className={styles.sectionHeader}
                onClick={() =>
                  setOpenSections((p) => ({ ...p, bank: !p.bank }))
                }
              >
                <h3>
                  <Landmark size={18} /> Bank Account Details
                </h3>
                {openSections.bank ? (
                  <ChevronUp size={20} />
                ) : (
                  <ChevronDown size={20} />
                )}
              </div>
              {openSections.bank && (
                <div className={styles.sectionBody}>
                  <div className={styles.detailsGrid}>
                    <div className={styles.column}>
                      <div className={styles.field}>
                        <label>Bank Name</label>
                        <strong>
                          {userData?.bankDocumentVerification?.bankName}
                        </strong>
                      </div>
                      <div className={styles.field}>
                        <label>Account Number</label>
                        <strong>
                          {userData?.bankDocumentVerification?.accountNumber}
                        </strong>
                      </div>
                    </div>
                    <div className={styles.column}>
                      <div className={styles.field}>
                        <label>IFSC Code</label>
                        <strong>
                          {userData?.bankDocumentVerification?.ifscCode}
                        </strong>
                      </div>
                      <div className={styles.field}>
                        <label>Account Holder</label>
                        <strong>
                          {userData?.bankDocumentVerification?.accountName}
                        </strong>
                      </div>
                    </div>
                  </div>
                  <div
                    className={styles.imageBox}
                    style={{ maxWidth: "400px", marginTop: "15px" }}
                  >
                    <img
                      src={userData?.bankDocumentVerification?.bankPassbook}
                      alt="Passbook"
                    />
                    <div
                      className={styles.imageOverlay}
                      onClick={() =>
                        window.open(
                          userData?.bankDocumentVerification?.bankPassbook,
                        )
                      }
                    >
                      <Eye size={20} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className={styles.centerBox}>Related Data Coming Soon...</div>
        )}
      </div>

      {/* REJECTION MODAL */}
      {showRejectModal && (
        <div
          className={styles.modalOverlay}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div
            className={styles.modalContent}
            style={{
              background: "#fff",
              padding: "20px",
              borderRadius: "12px",
              width: "400px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: "15px",
              }}
            >
              <h3>Reject KYC</h3>
              <X
                style={{ cursor: "pointer" }}
                onClick={() => setShowRejectModal(false)}
              />
            </div>
            <textarea
              style={{
                width: "100%",
                height: "100px",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #ddd",
              }}
              placeholder="Reason for rejection..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
            <button
              onClick={handleRejectSubmit}
              style={{
                width: "100%",
                marginTop: "15px",
                background: "#ee5d50",
                color: "#fff",
                padding: "10px",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Confirm Rejection
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgentDetail;

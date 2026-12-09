import React, { useState, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getUserById,
  verifyUserDocuments,
  verifyCoordinator,
  verifyBankDocument,
} from "../../services/userServices";
import { fetchLocations, fetchAllCities, fetchAllStates } from "../../services/locationServices";
import {
  ChevronUp,
  ChevronDown,
  UserCheck,
  Eye,
  Landmark,
  FileCheck,
  CheckCircle,
  XCircle,
  AlertCircle,
  X,
} from "lucide-react";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import { fetchBookings } from "../../services/bookingServices";
import styles from "./agentDetail.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import bookingStyles from "../Location/locationList.module.css";
import usersStyles from "../Users/users.module.css";

const AgentDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const isCoordinatorPath = location.pathname.includes("coordinators");

  // --- States ---
  const [activeTab, setActiveTab] = useState("Details");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectType, setRejectType] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [openSections, setOpenSections] = useState({
    personal: true,
    bank: true,
    kyc: true,
  });

  // Booking states
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingSort, setBookingSort] = useState({ key: "createdAt", direction: "desc" });

  // --- Fetch Data ---
  const { data: bookingsResponse, isLoading: isLoadingBookings } = useQuery({
    queryKey: ["agentBookings", id, bookingPage, bookingSort.key, bookingSort.direction],
    queryFn: () => fetchBookings({
      [isCoordinatorPath ? "coordinatorId" : "agentId"]: id,
      page: bookingPage,
      limit: 10,
      sortBy: bookingSort.key,
      sortOrder: bookingSort.direction
    }),
    enabled: !!id && activeTab === "Bookings",
  });

  const {
    data: apiResponse,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["user", id],
    queryFn: () => getUserById(id),
    enabled: !!id,
  });

  const { data: locationsData } = useQuery({
    queryKey: ["locations"],
    queryFn: () => fetchLocations({ limit: 1000 }),
  });

  const { data: citiesData } = useQuery({
    queryKey: ["cities"],
    queryFn: () => fetchAllCities({ limit: 1000 }),
  });

  const { data: statesData } = useQuery({
    queryKey: ["states"],
    queryFn: () => fetchAllStates({ limit: 1000 }),
  });
  
  const locations = Array.isArray(locationsData) ? locationsData : (locationsData?.data || []);
  const cities = Array.isArray(citiesData) ? citiesData : (citiesData?.data || []);
  const states = Array.isArray(statesData) ? statesData : (statesData?.data || []);

  const getLocationName = (locId) => {
    if (!locId) return "Unknown";
    let loc = locations.find(l => l.id === locId || l._id === locId);
    if (loc) return loc.name || loc.city || loc.state || locId;

    loc = cities.find(c => c.id === locId || c._id === locId);
    if (loc) return loc.city || loc.name || locId;

    loc = states.find(s => s.id === locId || s._id === locId);
    if (loc) return loc.state || loc.name || locId;

    return locId;
  };

  const userData = apiResponse?.data || apiResponse;

  const bookingColumns = [
    {
      header: "BOOKING - ID",
      key: "bookingReference",
      render: (row) => (
        <span
          className={bookingStyles.locationNameLink}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            navigate(`/booking/${row._id?.$oid || row._id}`);
          }}
        >
          {row.bookingReference || "N/A"}
        </span>
      ),
    },
    {
      header: "BOOKING - STATUS",
      key: "status",
      render: (row) => {
        const val = row.status || "N/A";
        const isSuccess = val === "Succeeded" || val === "PAID" || val === "CONFIRMED" || val === "COMPLETED";
        const isOngoing = val !== "COMPLETED" && val !== "CANCELLED";
        
        const className = isSuccess ? usersStyles.statusActive : usersStyles.statusInactive;
        let displayVal = val;
        
        if (isOngoing && row.execution?.stage) {
          displayVal = `${val} - ${row.execution.stage}`;
        }
        
        return (
          <div title={displayVal}>
            <span className={className}>
              {displayVal.replace(/_/g, " ")}
            </span>
          </div>
        );
      }
    },
    {
      header: "SCHEDULED FOR",
      key: "scheduledAt",
      render: (row) => (
        <span className={commonStyles.cellText}>
          {new Date(row.scheduledAt).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      ),
    },
  ];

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

  const approveCoordinatorMutation = useMutation({
    mutationFn: (payload) => verifyCoordinator(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["user", id]);
      setShowRejectModal(false);
      setRejectionReason("");
      alert("Coordinator status updated successfully!");
    },
  });

  const verifyBankMutation = useMutation({
    mutationFn: (payload) => verifyBankDocument(payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["user", id]);
      setShowRejectModal(false);
      setRejectionReason("");
      alert("Bank verification status updated successfully!");
    },
  });

  // --- Handlers ---
  const handleApproveKYC = () => {
    // Check if documents exist before approving
    const hasAadhar = userData?.documentVerification?.aadharCard;
    const hasPan = userData?.documentVerification?.panCard;

    if (!hasAadhar || !hasPan) {
      return alert("Cannot approve! Documents are missing.");
    }

    verifyMutation.mutate({ userId: id, type: "document", status: "APPROVED" });
  };

  const handleApproveBank = () => {
    const hasBankDoc = userData?.bankDocumentVerification?.bankPassbook;
    if (!hasBankDoc) {
      return alert("Cannot approve! Bank document is missing.");
    }
    verifyBankMutation.mutate({ userId: id, type: "bank", status: "APPROVED" });
  };

  const handleRejectSubmit = () => {
    if (!rejectionReason.trim()) return alert("Please enter a reason");
    if (rejectType === "COORDINATOR") {
      approveCoordinatorMutation.mutate({ status: "REJECTED", rejectionReason });
    } else if (rejectType === "BANK") {
      const hasBankDoc = userData?.bankDocumentVerification?.bankPassbook;
      if (!hasBankDoc) {
        return alert("Cannot reject! Bank document is missing.");
      }
      verifyBankMutation.mutate({
        userId: id,
        type: "bank",
        status: "REJECTED",
        rejectionReason,
      });
    } else {
      verifyMutation.mutate({
        userId: id,
        type: "document",
        status: "REJECTED",
        rejectionReason,
      });
    }
  };

  if (isLoading) return <Loader fullPage={true} text="Loading Agent Details..." />;
  if (isError)
    return (
      <div className={styles.centerBox}>
        <AlertCircle size={40} color="red" />
        <p>User not found!</p>
      </div>
    );

  const labelType = isCoordinatorPath ? "Coordinator" : "Agent";

  const renderDocument = (url, label) => {
    const isValidUrl =
      url && (url.startsWith("http") || url.startsWith("data:image"));

    if (isValidUrl) {
      return (
        <div className={styles.imageBox}>
          <img src={url} alt={label} />
          <div
            className={styles.imageOverlay}
            onClick={() => window.open(url, "_blank")}
          >
            <Eye size={20} />
          </div>
        </div>
      );
    }

    return (
      <div className={styles.noDocPlaceholder}>
        <div className={styles.placeholderIcon}>
          <FileCheck size={32} strokeWidth={1.5} />
        </div>
        <span>{label} Not Uploaded</span>
      </div>
    );
  };

  return (
    <div className={styles.container}>
      {/* Header Actions */}
      <div className={styles.header}>
        <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
          <button className={commonStyles.backBtn} onClick={() => navigate(-1)}>
            Back
          </button>
          <h1 className={styles.pageTitle} style={{ margin: 0 }}>{labelType} Detail</h1>
        </div>
        <div className={styles.headerActions}>
          <div className={styles.adminActionBtns}>
            {isCoordinatorPath && (
              <>
                <button
                  className={styles.approveBtn}
                  style={{
                    opacity: (!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || userData?.coordinatorProfile?.approvalStatus === "APPROVED") ? 0.5 : 1,
                    cursor: (!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || userData?.coordinatorProfile?.approvalStatus === "APPROVED") ? "not-allowed" : "pointer",
                  }}
                  onClick={() => approveCoordinatorMutation.mutate({ status: "APPROVED" })}
                  disabled={!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || approveCoordinatorMutation.isPending || userData?.coordinatorProfile?.approvalStatus === "APPROVED"}
                  title={userData?.documentVerification?.status !== "APPROVED" ? "Approve KYC first" : ""}
                >
                  <CheckCircle size={14} /> {userData?.coordinatorProfile?.approvalStatus === "APPROVED" ? "Approved" : "Approve"}
                </button>
                <button
                  className={styles.rejectBtn}
                  style={{
                    opacity: (!userData?.isActive || userData?.coordinatorProfile?.approvalStatus === "APPROVED") ? 0.5 : 1,
                    cursor: (!userData?.isActive || userData?.coordinatorProfile?.approvalStatus === "APPROVED") ? "not-allowed" : "pointer",
                  }}
                  onClick={() => { setRejectType("COORDINATOR"); setShowRejectModal(true); }}
                  disabled={!userData?.isActive || approveCoordinatorMutation.isPending || userData?.coordinatorProfile?.approvalStatus === "APPROVED"}
                >
                  <XCircle size={14} /> Reject
                </button>
              </>
            )}
            {/* Header Approve/Reject for KYC */}
            <button
              className={styles.approveBtn}
              style={{
                background: "#fff",
                opacity: (!userData?.isActive || !userData?.documentVerification?.aadharCard || userData?.documentVerification?.status === "APPROVED") ? 0.5 : 1,
                cursor: (!userData?.isActive || !userData?.documentVerification?.aadharCard || userData?.documentVerification?.status === "APPROVED")
                  ? "not-allowed"
                  : "pointer",
              }}
              onClick={handleApproveKYC}
              disabled={!userData?.isActive || !userData?.documentVerification?.aadharCard || userData?.documentVerification?.status === "APPROVED"}
            >
              <CheckCircle size={14} /> {userData?.documentVerification?.status === "APPROVED" ? "KYC Approved" : "Approve KYC"}
            </button>
            <button
              className={styles.rejectBtn}
              style={{
                opacity: (!userData?.isActive || userData?.documentVerification?.status === "APPROVED") ? 0.5 : 1,
                cursor: (!userData?.isActive || userData?.documentVerification?.status === "APPROVED") ? "not-allowed" : "pointer",
              }}
              onClick={() => { setRejectType("KYC"); setShowRejectModal(true); }}
              disabled={!userData?.isActive || userData?.documentVerification?.status === "APPROVED"}
            >
              <XCircle size={18} /> Reject KYC
            </button>

            {/* Header Approve/Reject for Bank */}
            <button
              className={styles.approveBtn}
              style={{
                background: "#fff",
                opacity: (!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || !userData?.bankDocumentVerification?.bankPassbook || userData?.bankDocumentVerification?.status === "APPROVED") ? 0.5 : 1,
                cursor: (!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || !userData?.bankDocumentVerification?.bankPassbook || userData?.bankDocumentVerification?.status === "APPROVED")
                  ? "not-allowed"
                  : "pointer",
              }}
              onClick={handleApproveBank}
              disabled={!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || !userData?.bankDocumentVerification?.bankPassbook || userData?.bankDocumentVerification?.status === "APPROVED"}
              title={
                !userData?.bankDocumentVerification?.bankPassbook
                  ? "Bank document not uploaded"
                  : userData?.documentVerification?.status !== "APPROVED"
                  ? "Approve KYC first"
                  : ""
              }
            >
              <CheckCircle size={14} /> {userData?.bankDocumentVerification?.status === "APPROVED" ? "Bank Approved" : "Approve Bank"}
            </button>
            <button
              className={styles.rejectBtn}
              style={{
                opacity: (!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || !userData?.bankDocumentVerification?.bankPassbook || userData?.bankDocumentVerification?.status === "APPROVED" || userData?.bankDocumentVerification?.status === "REJECTED") ? 0.5 : 1,
                cursor: (!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || !userData?.bankDocumentVerification?.bankPassbook || userData?.bankDocumentVerification?.status === "APPROVED" || userData?.bankDocumentVerification?.status === "REJECTED") ? "not-allowed" : "pointer",
              }}
              onClick={() => { setRejectType("BANK"); setShowRejectModal(true); }}
              disabled={!userData?.isActive || userData?.documentVerification?.status !== "APPROVED" || !userData?.bankDocumentVerification?.bankPassbook || userData?.bankDocumentVerification?.status === "APPROVED" || userData?.bankDocumentVerification?.status === "REJECTED"}
              title={
                !userData?.bankDocumentVerification?.bankPassbook
                  ? "Bank document not uploaded"
                  : userData?.documentVerification?.status !== "APPROVED"
                  ? "Approve KYC first"
                  : ""
              }
            >
              <XCircle size={18} /> {userData?.bankDocumentVerification?.status === "REJECTED" ? "Bank Rejected" : "Reject Bank"}
            </button>
            <button
              className={
                userData?.isActive ? styles.rejectBtn : styles.approveBtn
              }
              onClick={() => statusMutation.mutate()}
            >
              {userData?.isActive ? (
                <XCircle size={14} />
              ) : (
                <CheckCircle size={14} />
              )}
              {userData?.isActive ? "Deactivate" : "Activate"}
            </button>
          </div>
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
          className={activeTab === "Bookings" ? styles.tabActive : styles.tab}
          onClick={() => setActiveTab("Bookings")}
        >
          All my bookings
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
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label>Email</label>
                    <div className={styles.editableField}>
                      <span>{userData?.email}</span>
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label>Phone</label>
                    <div className={styles.editableField}>
                      <span>{userData?.phoneNumber}</span>
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label>Serviceable Location</label>
                    <div className={styles.editableField}>
                      <span>
                        {(userData?.serviceableLocations?.length > 0 || userData?.coordinatorProfile?.serviceableLocations?.length > 0)
                          ? (userData?.serviceableLocations || userData?.coordinatorProfile?.serviceableLocations).map(loc => getLocationName(loc.locationId || loc)).join(", ")
                          : "N/A"}
                      </span>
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

            {/* 2. KYC Section - Updated */}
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
                    {renderDocument(
                      userData?.documentVerification?.aadharCard,
                      "Aadhar",
                    )}
                  </div>
                  <div className={styles.docCard}>
                    <p>PAN Card</p>
                    {renderDocument(
                      userData?.documentVerification?.panCard,
                      "PAN",
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Bank Section */}
            {/* 3. Bank Account Details Section */}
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
                  {/* Bank Info Grid */}
                  <div className={styles.detailsGrid}>
                    <div className={styles.column}>
                      <div className={styles.field}>
                        <label>Bank Name</label>
                        <strong>
                          {userData?.bankDocumentVerification?.bankName ||
                            "N/A"}
                        </strong>
                      </div>
                      <div className={styles.field}>
                        <label>Account Number</label>
                        <strong>
                          {userData?.bankDocumentVerification?.accountNumber ||
                            "N/A"}
                        </strong>
                      </div>
                    </div>
                    <div className={styles.column}>
                      <div className={styles.field}>
                        <label>IFSC Code</label>
                        <strong>
                          {userData?.bankDocumentVerification?.ifscCode ||
                            "N/A"}
                        </strong>
                      </div>
                      <div className={styles.field}>
                        <label>Account Holder</label>
                        <strong>
                          {userData?.bankDocumentVerification?.accountName ||
                            "N/A"}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Passbook Image / Placeholder */}
                  <div
                    className={styles.bankDocWrapper}
                    style={{ marginTop: "20px" }}
                  >
                    <p className={styles.subLabel}>
                      Passbook / Cancelled Cheque
                    </p>
                    <div style={{ maxWidth: "450px" }}>
                      {renderDocument(
                        userData?.bankDocumentVerification?.bankPassbook,
                        "Bank Document",
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : activeTab === "Bookings" ? (
          <div className={commonStyles.card} style={{ marginTop: "20px" }}>
            <div className={commonStyles.responsiveTable} style={{ height: '350px', overflowY: 'auto', width: '100%', margin: '0', marginBottom: '60px' }}>
              <Table
                columns={bookingColumns}
                data={bookingsResponse?.data || []}
                isLoading={isLoadingBookings}
                sortConfig={bookingSort}
                onSort={(key) =>
                  setBookingSort((p) => ({
                    key,
                    direction: p.key === key && p.direction === "asc" ? "desc" : "asc",
                  }))
                }
              />
            </div>
            {((bookingsResponse?.totalPages || 1) >= 1) && (
              <Pagination
                currentPage={bookingPage}
                totalPages={bookingsResponse?.totalPages || 1}
                totalItems={bookingsResponse?.total || (bookingsResponse?.data || []).length}
                onPageChange={setBookingPage}
                itemName="bookings"
              />
            )}
          </div>
        ) : null}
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
              <h3>{rejectType === "COORDINATOR" ? "Reject Coordinator" : "Reject KYC"}</h3>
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

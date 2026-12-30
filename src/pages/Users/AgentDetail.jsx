import { usePermission } from "../../hooks/usePermission";
import React, { useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getUserById, verifyCoordinator, deactivateUser } from "../../services/userServices";
import { CheckCircle, MapPin, XCircle } from "lucide-react";
import UserProfileDetails from "./UserProfileDetails";
import agentStyles from "./agentDetail.module.css";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import { fetchBookings } from "../../services/bookingServices";
import styles from "./userDetail.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import bookingStyles from "../Location/locationList.module.css";
import usersStyles from "../Users/users.module.css";

const AgentDetail = () => {
  const { canAccess } = usePermission();
  const canReadBookings = canAccess("booking.read");
  const canManageApproval = canAccess("coordinator.approve");
  const canManageStatus = canAccess("coordinator.status");
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const isCoordinatorPath = location.pathname.includes("coordinators");

  // --- States ---
  const [activeTab, setActiveTab] = useState("Details");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionError, setActionError] = useState("");

  // Booking states
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingSort, setBookingSort] = useState({ key: "createdAt", direction: "desc" });

  // --- Fetch Data ---
  const { data: bookingsResponse, isLoading: isLoadingBookings } = useQuery({
    queryKey: ["agentBookings", id, bookingPage, bookingSort.key, bookingSort.direction],
    queryFn: () =>
      fetchBookings({
        [isCoordinatorPath ? "coordinatorId" : "agentId"]: id,
        page: bookingPage,
        limit: 17,
        sortBy: bookingSort.key,
        sortOrder: bookingSort.direction,
      }),
    enabled: !!id && canReadBookings && activeTab === "Bookings",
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

  const userData = apiResponse?.data || apiResponse;

  const bookingColumns = [
    {
      header: "ID",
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
      header: "STATUS",
      key: "status",
      render: (row) => {
        const val = row.status || "N/A";
        const isSuccess =
          val === "Succeeded" || val === "PAID" || val === "CONFIRMED" || val === "COMPLETED";
        const isOngoing = val !== "COMPLETED" && val !== "CANCELLED";

        const className = isSuccess ? usersStyles.statusActive : usersStyles.statusInactive;
        let displayVal = val;

        if (isOngoing && row.execution?.stage) {
          displayVal = `${val} - ${row.execution.stage}`;
        }

        return (
          <div title={displayVal}>
            <span className={className}>{displayVal.replace(/_/g, " ")}</span>
          </div>
        );
      },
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

  const statusMutation = useMutation({
    mutationFn: () => {
      if (!canManageStatus) throw new Error("Access denied");
      return deactivateUser(id, userData.isActive);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user", id] }),
    onError: (e) => setActionError(e.message),
  });
  const approvalMutation = useMutation({
    mutationFn: async (payload) => {
      if (!canManageApproval) throw new Error("Access denied");
      const result = await verifyCoordinator(id, payload);
      if (result?.success !== true) throw new Error(result?.message || "Approval failed");
      return result;
    },
    onSuccess: async () => {
      setShowRejectModal(false);
      setRejectionReason("");
      await queryClient.invalidateQueries({ queryKey: ["user", id] });
    },
    onError: (e) => setActionError(e.response?.data?.message || e.message),
  });
  if (isLoading) return <Loader fullPage text="Loading Coordinator Details..." />;
  if (isError || !userData)
    return (
      <div className={styles.container}>
        Unable to load coordinator details. <button onClick={() => refetch()}>Retry</button>
      </div>
    );
  const profile = userData.coordinatorProfile || {};
  const busy = approvalMutation.isPending || statusMutation.isPending;
  const eligible =
    userData.role === "COORDINATOR" && !!userData.coordinatorProfile && userData.isActive === true;
  const canApprove =
    canManageApproval &&
    eligible &&
    userData.isOtpVerified &&
    userData.isComplete &&
    userData.isDocumentVerified &&
    profile.approvalStatus !== "APPROVED";
  const canReject =
    canManageApproval &&
    eligible &&
    profile.approvalStatus !== "APPROVED" &&
    profile.approvalStatus !== "REJECTED";
  const serviceLocations = Array.isArray(profile.serviceableLocations)
    ? profile.serviceableLocations
    : [];

  const locationNames = [
    ...new Set(
      serviceLocations.map((item) => {
        const name = item?.locationId?.name;

        return typeof name === "string" && name.trim() ? name.trim() : "Location unavailable";
      }),
    ),
  ];

  const locationBadges =
    locationNames.length > 0 ? (
      <span className={styles.serviceableLocations}>
        {locationNames.map((name) => (
          <span
            key={name}
            className={
              name === "Location unavailable"
                ? `${styles.locationBadge} ${styles.locationUnavailable}`
                : styles.locationBadge
            }
          >
            <MapPin size={13} aria-hidden="true" />

            {name}
          </span>
        ))}
      </span>
    ) : (
      "N/A"
    );
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div style={{ display: "flex", gap: 15, alignItems: "center", marginBottom: 20 }}>
          <button className={commonStyles.backBtn} onClick={() => navigate(-1)}>
            Back
          </button>
          <h1 className={styles.pageTitle} style={{ margin: 0 }}>
            Coordinator Detail
          </h1>
        </div>
      </div>
      <div className={styles.tabs}>
        {(canReadBookings ? ["Details", "Bookings"] : ["Details"]).map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? styles.tabActive : styles.tab}
            onClick={() => setActiveTab(tab)}
          >
            {tab === "Bookings" ? "All My Bookings" : tab}
          </button>
        ))}
      </div>
      <div className={styles.mainContent}>
        {activeTab === "Details" || !canReadBookings ? (
          <>
            <UserProfileDetails
              key={id}
              id={id}
              user={userData}
              extraRows={[
                [`Serviceable Locations (${locationNames.length})`, locationBadges],
                ["Coordinator Approval", profile.approvalStatus],
                ["Approval Rejection Reason", profile.approvalRejectionReason],
                ["Availability", profile.availabilityStatus],
              ]}
            />
            <section className={agentStyles.sectionCard}>
              <div className={agentStyles.sectionHeader}>
                <h3>Coordinator Approval & Account Status</h3>
              </div>
              <div className={agentStyles.sectionBody}>
                <div className={agentStyles.adminActionBtns}>
                  {canManageApproval && (
                    <button
                      className={agentStyles.approveBtn}
                      disabled={busy || !canApprove}
                      onClick={() => {
                        setActionError("");
                        if (window.confirm("Approve coordinator?"))
                          approvalMutation.mutate({ status: "APPROVED" });
                      }}
                    >
                      <CheckCircle size={14} /> Approve Coordinator
                    </button>
                  )}
                  {canManageApproval && (
                    <button
                      className={agentStyles.rejectBtn}
                      disabled={busy || !canReject}
                      onClick={() => {
                        setActionError("");
                        setRejectionReason("");
                        setShowRejectModal(true);
                      }}
                    >
                      <XCircle size={14} /> Reject Coordinator
                    </button>
                  )}
                  {canManageStatus && (
                    <button
                      className={userData.isActive ? agentStyles.rejectBtn : agentStyles.approveBtn}
                      disabled={busy || typeof userData.isActive !== "boolean"}
                      onClick={() => {
                        setActionError("");
                        if (window.confirm("Change account status?")) statusMutation.mutate();
                      }}
                    >
                      {userData.isActive ? "Deactivate" : "Activate"}
                    </button>
                  )}
                </div>
                {canManageApproval && !canApprove && profile.approvalStatus !== "APPROVED" && (
                  <p className={styles.verificationHint}>
                    Approval requires an active, OTP-verified, completed profile and verified
                    identity documents.
                  </p>
                )}
                {actionError && !showRejectModal && (
                  <p role="alert" className={styles.verificationError}>
                    {actionError}
                  </p>
                )}
              </div>
            </section>
          </>
        ) : activeTab === "Bookings" ? (
          <div className={`${commonStyles.card} ${styles.bookingHistoryCard}`}>
            <div className={`${commonStyles.responsiveTable} ${styles.bookingHistoryTable}`}>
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
            {(bookingsResponse?.totalPages || 1) >= 1 && (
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

      {canManageApproval && showRejectModal && (
        <div className={styles.verificationOverlay}>
          <form
            className={styles.verificationDialog}
            role="dialog"
            aria-modal="true"
            aria-label="Reject coordinator"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                !busy &&
                canReject &&
                rejectionReason.trim().length >= 3 &&
                rejectionReason.trim().length <= 500
              )
                approvalMutation.mutate({
                  status: "REJECTED",
                  rejectionReason: rejectionReason.trim(),
                });
            }}
          >
            <h3>Reject Coordinator</h3>
            <label htmlFor="coordinator-reason">Reason for rejection</label>
            <textarea
              id="coordinator-reason"
              required
              minLength={3}
              maxLength={500}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              disabled={busy}
            />
            {actionError && (
              <p role="alert" className={styles.verificationError}>
                {actionError}
              </p>
            )}
            <div className={agentStyles.adminActionBtns}>
              <button
                type="button"
                className={agentStyles.approveBtn}
                disabled={busy}
                onClick={() => setShowRejectModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={agentStyles.rejectBtn}
                disabled={busy || !canReject || rejectionReason.trim().length < 3}
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
export default AgentDetail;

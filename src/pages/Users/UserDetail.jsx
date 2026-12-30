import { usePermission } from "../../hooks/usePermission";
import React, { useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getUserById } from "../../services/userServices";
import { fetchBookings } from "../../services/bookingServices";
import FamilyTreeDetail from "../FamilyTree/Trees/FamilyTreeDetail";
import UserProfileDetails from "./UserProfileDetails";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./userDetail.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import bookingStyles from "../Location/locationList.module.css";
import usersStyles from "../Users/users.module.css";

const UserDetail = () => {
  const { canAccess } = usePermission();
  const canTree = canAccess("family_tree.read_any");
  const canBookings = canAccess("booking.read");
  const { id } = useParams(); // Ye hi hamari userId hai
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("userTab");
  const activeTab =
    (requestedTab === "FamilyTree" && canTree) || (requestedTab === "Bookings" && canBookings)
      ? requestedTab
      : "Details";

  const setActiveTab = (tab) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (tab === "Details") next.delete("userTab");
      else next.set("userTab", tab);
      if (tab !== "FamilyTree") {
        next.delete("tab");
        next.delete("memberId");
      }
      return next;
    });
  };

  // Booking states
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingSort, setBookingSort] = useState({ key: "createdAt", direction: "desc" });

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

  const {
    data: bookingsResponse,
    isLoading: isLoadingBookings,
    isError: isBookingsError,
    refetch: refetchBookings,
  } = useQuery({
    queryKey: ["userBookings", id, bookingPage, bookingSort.key, bookingSort.direction],
    queryFn: () =>
      fetchBookings({
        userId: id,
        page: bookingPage,
        limit: 17,
        sortBy: bookingSort.key,
        sortOrder: bookingSort.direction,
      }),
    enabled: !!id && activeTab === "Bookings",
  });

  const userData = apiResponse?.data || apiResponse;

  const bookingColumns = [
    {
      header: "ID",
      key: "bookingReference",
      render: (row) => {
        const bookingId = row._id?.$oid || row._id || row.id;
        return (
          <span
            className={bookingStyles.locationNameLink}
            role="link"
            tabIndex={0}
            onClick={() => {
              if (bookingId) {
                navigate(`/booking/${bookingId}`);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && bookingId) {
                navigate(`/booking/${bookingId}`);
              }
            }}
          >
            {row.bookingReference || "—"}
          </span>
        );
      },
    },
    {
      header: "BOOKED ON",
      key: "createdAt",
      render: (row) => (
        <span className={commonStyles.cellText}>
          {row.createdAt && !Number.isNaN(Date.parse(row.createdAt))
            ? new Date(row.createdAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "—"}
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
        const isOngoing =
          val === "ACCEPTED" || val === "IN_PROGRESS" || val === "ASSIGNED" || val === "STARTED";

        const className = isSuccess ? usersStyles.statusActive : usersStyles.statusInactive;
        let displayVal = val;

        // Show execution stage if ongoing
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
          {row.scheduledAt && !Number.isNaN(Date.parse(row.scheduledAt))
            ? new Date(row.scheduledAt).toLocaleString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : "—"}
        </span>
      ),
    },
  ];

  if (isLoading) return <Loader fullPage={true} text="Loading User Details..." />;

  if (isError || !userData)
    return (
      <div className={styles.container}>
        Unable to load user details. <button onClick={() => refetch()}>Retry</button>
      </div>
    );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
          <button className={commonStyles.backBtn} onClick={() => navigate(-1)}>
            Back
          </button>
          <h1 className={styles.pageTitle} style={{ margin: 0 }}>
            User Detail
          </h1>
        </div>
      </div>

      <div className={styles.tabs}>
        {/* <button
          className={activeTab === "Related" ? styles.tabActive : styles.tab}
          onClick={() => setActiveTab("Related")}
        >
          Related
        </button> */}
        <button
          className={activeTab === "Details" ? styles.tabActive : styles.tab}
          onClick={() => setActiveTab("Details")}
        >
          Details
        </button>
        {canTree && (
          <button
            className={activeTab === "FamilyTree" ? styles.tabActive : styles.tab}
            onClick={() => setActiveTab("FamilyTree")}
          >
            Family Tree
          </button>
        )}
        {canBookings && (
          <button
            className={activeTab === "Bookings" ? styles.tabActive : styles.tab}
            onClick={() => setActiveTab("Bookings")}
          >
            All My Bookings
          </button>
        )}
      </div>

      <div className={styles.mainContent}>
        {activeTab === "Details" && <UserProfileDetails key={id} id={id} user={userData} />}
        {activeTab === "FamilyTree" && <FamilyTreeDetail key={id} ownerId={id} embedded />}

        {activeTab === "Bookings" && (
          <div className={styles.userBookingsCard}>
            {isBookingsError ? (
              <div className={styles.userBookingsError} role="alert">
                Unable to load bookings.{" "}
                <button type="button" onClick={() => refetchBookings()}>
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div className={styles.userBookingsTable}>
                  <Table
                    columns={bookingColumns}
                    data={bookingsResponse?.data || []}
                    loading={isLoadingBookings}
                    sortConfig={bookingSort}
                    onSort={(key) =>
                      setBookingSort((p) => ({
                        key,
                        direction: p.key === key && p.direction === "asc" ? "desc" : "asc",
                      }))
                    }
                  />
                </div>
                {!isLoadingBookings && (
                  <div className={styles.userBookingsPagination}>
                    <Pagination
                      currentPage={bookingPage}
                      totalPages={bookingsResponse?.totalPages || 1}
                      totalItems={bookingsResponse?.total || (bookingsResponse?.data || []).length}
                      onPageChange={setBookingPage}
                      itemName="bookings"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserDetail;

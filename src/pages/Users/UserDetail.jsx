import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getUserById, fetchFamilyTree } from "../../services/userServices";
import { fetchBookings } from "../../services/bookingServices";
import { Pencil, ChevronUp, ChevronDown, User, Download } from "lucide-react";
import { exportDataAPI, extractExportId } from "../../utils/exportUtils";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./userDetail.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import bookingStyles from "../Location/locationList.module.css";
import usersStyles from "../Users/users.module.css";

const UserDetail = () => {
  const { id } = useParams(); // Ye hi hamari userId hai
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("Details");
  const [openSections, setOpenSections] = useState({
    family: true,
    address: true,
  });

  // Booking states
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingSort, setBookingSort] = useState({ key: "createdAt", direction: "desc" });

  const { data: apiResponse, isLoading } = useQuery({
    queryKey: ["user", id],
    queryFn: () => getUserById(id),
    enabled: !!id,
  });

  const { data: bookingsResponse, isLoading: isLoadingBookings } = useQuery({
    queryKey: ["userBookings", id, bookingPage, bookingSort.key, bookingSort.direction],
    queryFn: () => fetchBookings({
      userId: id,
      page: bookingPage,
      limit: 10,
      sortBy: bookingSort.key,
      sortOrder: bookingSort.direction
    }),
    enabled: !!id && activeTab === "Bookings",
  });

  const { data: familyTreeResponse } = useQuery({
    queryKey: ["familyTree", id],
    queryFn: () => fetchFamilyTree(id),
    enabled: !!id,
  });
  const familyTreePayload = familyTreeResponse?.data || familyTreeResponse;
  const familyTreeData = familyTreePayload?.familyTree || familyTreePayload;


  
  const userData = apiResponse?.data || apiResponse;

  const bookingColumns = [
    {
      header: "BOOKING - ID",
      key: "bookingReference",
      render: (row) => (
        <span
          className={bookingStyles.locationNameLink}
          onClick={() => navigate(`/bookings/${row.id}`)}
        >
          {row.bookingReference}
        </span>
      ),
    },
    {
      header: "BOOKED ON",
      key: "createdAt",
      render: (row) => (
        <span className={commonStyles.cellText}>
          {new Date(row.createdAt).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </span>
      ),
    },
    {
      header: "BOOKING - STATUS",
      key: "status",
      render: (row) => {
        const val = row.status || "N/A";
        const isSuccess = val === "Succeeded" || val === "PAID" || val === "CONFIRMED" || val === "COMPLETED";
        const isOngoing = val === "ACCEPTED" || val === "IN_PROGRESS" || val === "ASSIGNED" || val === "STARTED";
        
        const className = isSuccess ? usersStyles.statusActive : usersStyles.statusInactive;
        let displayVal = val;
        
        // Show execution stage if ongoing
        if (val !== "COMPLETED" && val !== "CANCELLED" && row.execution?.stage) {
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

  const getFamilyFields = () => {
    const fields = [];
    if (familyTreeData?.nodes && familyTreeData.nodes.length > 0) {
      familyTreeData.nodes.forEach(node => {
        const { relation, fullName, gender, lifeStatus, dob, nativeVillage, caste, gotra, tehsil } = node.data;
        const relLabel = relation ? relation.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()) : "Relation";
        
        if (fullName) fields.push({ label: relLabel, value: fullName });
        if (gender) fields.push({ label: `${relLabel} Gender`, value: gender });
        if (lifeStatus) fields.push({ label: `${relLabel} Status`, value: lifeStatus });
        if (dob) fields.push({ label: `${relLabel} DOB`, value: new Date(dob).toLocaleDateString() });
        if (nativeVillage) fields.push({ label: `${relLabel} Village`, value: nativeVillage });
        if (tehsil) fields.push({ label: `${relLabel} Tehsil`, value: tehsil });
        if (caste) fields.push({ label: `${relLabel} Caste`, value: caste });
        if (gotra) fields.push({ label: `${relLabel} Gotra`, value: gotra });
      });
    } else {
      // Fallback to original empty structure if no data
      fields.push({ label: "Father", value: userData?.fatherName || "N/A" });
      fields.push({ label: "Grand Father", value: userData?.grandFatherName || "N/A" });
      fields.push({ label: "Great Grand Father", value: userData?.greatGrandFatherName || "N/A" });
      fields.push({ label: "Gotra", value: userData?.gotra || "N/A" });
      fields.push({ label: "Tehsil", value: userData?.tehsil || "N/A" });
    }
    return fields;
  };

  const familyFields = getFamilyFields();
  const midPoint = Math.ceil(familyFields.length / 2);
  const col1Fields = familyFields.slice(0, midPoint);
  const col2Fields = familyFields.slice(midPoint);

  const toggleSection = (section) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  if (isLoading) return <Loader fullPage={true} text="Loading User Details..." />;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
          <button className={commonStyles.backBtn} onClick={() => navigate(-1)}>
            Back
          </button>
          <h1 className={styles.pageTitle} style={{ margin: 0 }}>User Detail</h1>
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
        <button
          className={activeTab === "Bookings" ? styles.tabActive : styles.tab}
          onClick={() => setActiveTab("Bookings")}
        >
          All my bookings
        </button>
      </div>

      <div className={styles.mainContent}>
        {activeTab === "Details" && (
          <React.Fragment>
            <div className={styles.infoSection}>
              <div className={styles.detailsGrid}>
            <div className={styles.column}>
              <div className={styles.field}>
                <label>Full Name</label>
                <div className={styles.editableField}>
                  <span>{userData?.fullName || "N/A"}</span>
                </div>
              </div>
              <div className={styles.field}>
                <label>Phone</label>
                <div className={styles.editableField}>
                  <span>{userData?.phoneNumber || "N/A"}</span>
                </div>
              </div>
            </div>

            <div className={styles.column}>
              {userData?.userId && (
                <div className={styles.field}>
                  <label>User Id</label>
                  <span>{userData.userId}</span>
                </div>
              )}
              <div className={styles.field}>
                <label>Email</label>
                <div className={styles.editableField}>
                  <span>{userData?.email || "N/A"}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Family Tree Section */}
        <div className={styles.collapsibleCard}>
          <div
            className={styles.sectionHeader}
            onClick={() => toggleSection("family")}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
          >
            <h3>Family Tree Information</h3>
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <button 
                className={commonStyles.secondaryBtn} 
                style={{ padding: "4px 10px", fontSize: "12px", height: "auto" }}
                onClick={(e) => {
                  e.stopPropagation();
                  exportDataAPI(`/family-tree/users/${id}/export`, { memberIds: (familyTreeData?.nodes || []).map(extractExportId).filter(Boolean) }, "Family_Tree_Export");
                }}
              >
                <Download size={14} /> Export
              </button>
              {openSections.family ? (
                <ChevronUp size={20} />
              ) : (
                <ChevronDown size={20} />
              )}
            </div>
          </div>
          {openSections.family && (
            <div className={styles.detailsGrid}>
              <div className={styles.column}>
                {col1Fields.map((field, idx) => (
                  <div className={styles.field} key={`col1-${idx}`}>
                    <label>{field.label}</label>
                    <div className={styles.editableField}>
                      <span>{field.value}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className={styles.column}>
                {col2Fields.map((field, idx) => (
                  <div className={styles.field} key={`col2-${idx}`}>
                    <label>{field.label}</label>
                    <div className={styles.editableField}>
                      <span>{field.value}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Address Section hidden for now
        <div className={styles.collapsibleCard}>
          <div
            className={styles.sectionHeader}
            onClick={() => toggleSection("address")}
          >
            <h3>Address Information</h3>
            {openSections.address ? (
              <ChevronUp size={20} />
            ) : (
              <ChevronDown size={20} />
            )}
          </div>
          {openSections.address && (
            <div className={styles.detailsGrid}>
              <div className={styles.column}>
                <div className={styles.field}>
                  <label>State</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.state || "N/A"}</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Village</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.village || "N/A"}</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Address</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.street || "N/A"}</span>
                  </div>
                </div>
              </div>
              <div className={styles.column}>
                <div className={styles.field}>
                  <label>Pincode</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.pincode || "N/A"}</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label>City</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.city || "N/A"}</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Country</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.country || "N/A"}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        */}
        </React.Fragment>
        )}

        {activeTab === "Bookings" && (
          <div className={commonStyles.card}>
            {isLoadingBookings ? (
              <Loader text="Loading Bookings..." />
            ) : (
              <>
                <div className={commonStyles.responsiveTable} style={{ height: '350px', overflowY: 'auto', width: '100%', margin: '0', marginBottom: '60px' }}>
                  <Table
                    columns={bookingColumns}
                    data={bookingsResponse?.data || []}
                    sortConfig={bookingSort}
                    onSort={(key) =>
                      setBookingSort((p) => ({
                        key,
                        direction:
                          p.key === key && p.direction === "asc" ? "desc" : "asc",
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
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserDetail;

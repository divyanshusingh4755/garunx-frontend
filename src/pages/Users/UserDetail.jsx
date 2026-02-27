import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getUserById } from "../../services/userServices";
import { SquarePen, ChevronUp, ChevronDown, Loader2, User } from "lucide-react";
import styles from "./userDetail.module.css";

const UserDetail = () => {
  const { id } = useParams(); // Ye hi hamari userId hai
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("Details");
  const [openSections, setOpenSections] = useState({
    family: true,
    address: true,
  });

  const { data: apiResponse, isLoading } = useQuery({
    queryKey: ["user", id],
    queryFn: () => getUserById(id),
    enabled: !!id,
  });

  const userData = apiResponse?.data || apiResponse;

  const toggleSection = (section) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  if (isLoading)
    return (
      <div className={styles.center}>
        <Loader2 className={styles.spin} />
      </div>
    );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.breadcrumb}>
          <span onClick={() => navigate("/users")}>Users</span> /{" "}
          <strong>user Detail</strong>
        </div>
        <h1 className={styles.pageTitle}>User Detail</h1>
      </div>

      <div className={styles.summaryCard}>
        <div className={styles.profileIconBox}>
          <User size={24} color="#fff" />
        </div>
        <div className={styles.summaryInfo}>
          {/* user Id ki jagah ab userId (id) dikhegi */}
          <p>
            user Id : <strong>{id}</strong>
          </p>
        </div>
      </div>

      <div className={styles.tabs}>
        <button
          className={activeTab === "Related" ? styles.tabActive : styles.tab}
          onClick={() => setActiveTab("Related")}
        >
          Related
        </button>
        <button
          className={activeTab === "Details" ? styles.tabActive : styles.tab}
          onClick={() => setActiveTab("Details")}
        >
          Details
        </button>
      </div>

      <div className={styles.mainContent}>
        <div className={styles.infoSection}>
          <div className={styles.detailsGrid}>
            <div className={styles.column}>
              <div className={styles.field}>
                <label>User Id</label>
                <span>{id}</span>
              </div>
              <div className={styles.field}>
                <label>Booking Id</label>
                <div className={styles.editableField}>
                  <span className={styles.linkText}>
                    {userData?.bookingId || "N/A"}
                  </span>
                  <SquarePen size={14} className={styles.editIcon} />
                </div>
              </div>
              <div className={styles.field}>
                <label>Email</label>
                <div className={styles.editableField}>
                  <span>{userData?.email || "N/A"}</span>
                  <SquarePen size={14} className={styles.editIcon} />
                </div>
              </div>
              <div className={styles.field}>
                <label>Occupation</label>
                <div className={styles.editableField}>
                  <span>{userData?.occupation || "N/A"}</span>
                  <SquarePen size={14} className={styles.editIcon} />
                </div>
              </div>
            </div>

            <div className={styles.column}>
              <div className={styles.field}>
                <label>Owner</label>
                <span className={styles.linkText}>
                  {userData?.ownerName || "N/A"}
                </span>
              </div>
              <div className={styles.field}>
                <label>First Name</label>
                <div className={styles.editableField}>
                  <span>{userData?.fullName?.split(" ")[0] || "N/A"}</span>
                  <SquarePen size={14} className={styles.editIcon} />
                </div>
              </div>
              <div className={styles.field}>
                <label>Last Name</label>
                <div className={styles.editableField}>
                  <span>{userData?.fullName?.split(" ")[1] || "N/A"}</span>
                  <SquarePen size={14} className={styles.editIcon} />
                </div>
              </div>
              <div className={styles.field}>
                <label>Phone</label>
                <div className={styles.editableField}>
                  <span>{userData?.phoneNumber || "N/A"}</span>
                  <SquarePen size={14} className={styles.editIcon} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Family Tree Section with N/A */}
        <div className={styles.collapsibleCard}>
          <div
            className={styles.sectionHeader}
            onClick={() => toggleSection("family")}
          >
            <h3>Family Tree Information</h3>
            {openSections.family ? (
              <ChevronUp size={20} />
            ) : (
              <ChevronDown size={20} />
            )}
          </div>
          {openSections.family && (
            <div className={styles.detailsGrid}>
              <div className={styles.column}>
                <div className={styles.field}>
                  <label>Father</label>
                  <div className={styles.editableField}>
                    <span>{userData?.fatherName || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Grand Father</label>
                  <div className={styles.editableField}>
                    <span>{userData?.grandFatherName || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Gotra</label>
                  <div className={styles.editableField}>
                    <span>{userData?.gotra || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
              </div>
              <div className={styles.column}>
                <div className={styles.field}>
                  <label>Great Grand Father</label>
                  <div className={styles.editableField}>
                    <span>{userData?.greatGrandFatherName || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Tehsil</label>
                  <div className={styles.editableField}>
                    <span>{userData?.tehsil || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Address Section with N/A */}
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
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Village</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.village || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Address</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.street || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
              </div>
              <div className={styles.column}>
                <div className={styles.field}>
                  <label>Pincode</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.pincode || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>City</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.city || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Country</label>
                  <div className={styles.editableField}>
                    <span>{userData?.address?.country || "N/A"}</span>
                    <SquarePen size={14} className={styles.editIcon} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserDetail;

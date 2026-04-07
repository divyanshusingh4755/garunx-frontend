import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getUserById } from "../../services/userServices";
import { Pencil, ChevronUp, ChevronDown, User } from "lucide-react";
import Loader from "../../components/UI/Loader/Loader";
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

  if (isLoading) return <Loader fullPage={true} text="Loading User Details..." />;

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
          <User size={20} color="#fff" />
        </div>
        <div className={styles.summaryInfo}>
          {/* user Id ki jagah ab userId (id) dikhegi */}
          <p>
            User Id : <strong>{id}</strong>
          </p>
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
                </div>
              </div>
              <div className={styles.field}>
                <label>Email</label>
                <div className={styles.editableField}>
                  <span>{userData?.email || "N/A"}</span>
                </div>
              </div>
              <div className={styles.field}>
                <label>Occupation</label>
                <div className={styles.editableField}>
                  <span>{userData?.occupation || "N/A"}</span>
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
                </div>
              </div>
              <div className={styles.field}>
                <label>Last Name</label>
                <div className={styles.editableField}>
                  <span>{userData?.fullName?.split(" ")[1] || "N/A"}</span>
                </div>
              </div>
              <div className={styles.field}>
                <label>Phone</label>
                <div className={styles.editableField}>
                  <span>{userData?.phoneNumber || "N/A"}</span>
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
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Grand Father</label>
                  <div className={styles.editableField}>
                    <span>{userData?.grandFatherName || "N/A"}</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Gotra</label>
                  <div className={styles.editableField}>
                    <span>{userData?.gotra || "N/A"}</span>
                  </div>
                </div>
              </div>
              <div className={styles.column}>
                <div className={styles.field}>
                  <label>Great Grand Father</label>
                  <div className={styles.editableField}>
                    <span>{userData?.greatGrandFatherName || "N/A"}</span>
                  </div>
                </div>
                <div className={styles.field}>
                  <label>Tehsil</label>
                  <div className={styles.editableField}>
                    <span>{userData?.tehsil || "N/A"}</span>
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
      </div>
    </div>
  );
};

export default UserDetail;

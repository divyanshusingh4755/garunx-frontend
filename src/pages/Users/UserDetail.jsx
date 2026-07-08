import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getUserById } from "../../services/userServices";
import { fetchLocations, fetchAllCities, fetchAllStates } from "../../services/locationServices";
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
                <label>Email</label>
                <div className={styles.editableField}>
                  <span>{userData?.email || "N/A"}</span>
                </div>
              </div>
              <div className={styles.field}>
                <label>Saved Location</label>
                <div className={styles.editableField}>
                  <span>
                    {userData?.savedLocations && userData.savedLocations.length > 0
                      ? userData.savedLocations.map(locId => getLocationName(locId)).join(", ")
                      : "N/A"}
                  </span>
                </div>
              </div>
            </div>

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
      </div>
    </div>
  );
};

export default UserDetail;

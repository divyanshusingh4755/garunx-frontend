import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getUserById, fetchFamilyTree } from "../../services/userServices";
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

  const { data: familyTreeResponse } = useQuery({
    queryKey: ["familyTree", id],
    queryFn: () => fetchFamilyTree(id),
    enabled: !!id,
  });
  const familyTreePayload = familyTreeResponse?.data || familyTreeResponse;
  const familyTreeData = familyTreePayload?.familyTree || familyTreePayload;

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

        {/* Family Tree Section */}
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
      </div>
    </div>
  );
};

export default UserDetail;

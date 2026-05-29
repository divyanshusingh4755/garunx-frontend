import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import {
  fetchPackageDetail,
  updatePackageStatus,
} from "../../../services/packageServices";
import styles from "../packageDetail.module.css";

// Components
import PackageBasicDetails from "./components/PackageBasicDetails";
import PackageLocations from "./components/PackageLocations";
import PackageTiers from "./components/PackageTiers";
import PackageServices from "./components/PackageServices";
import PackagePricing from "./components/PackagePricing";

const PackageDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("Package Details");

  // Fetch data
  const {
    data: pkg,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["packageDetail", id],
    queryFn: () => fetchPackageDetail(id),
  });

  const statusMutation = useMutation({
    mutationFn: (isActive) => updatePackageStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", id]);
      queryClient.invalidateQueries(["packages"]);
    },
  });

  if (isLoading)
    return (
      <div className={styles.loaderWrapper}>
        <Loader2 className="gx-spin" size={40} />
      </div>
    );

  if (isError || !pkg)
    return (
      <div className={styles.container}>
        <button
          onClick={() => navigate("/manage-package")}
          className={styles.backBtn}
        >
          <ArrowLeft size={18} /> Back to List
        </button>
        <div className={styles.tableCard}>
          <h3
            style={{ textAlign: "center", padding: "40px", color: "#707EAE" }}
          >
            Package not found.
          </h3>
        </div>
      </div>
    );

  return (
    <div className={styles.container}>
      <button
        onClick={() => navigate("/manage-package")}
        className={styles.backBtn}
      >
        <ArrowLeft size={18} /> Back to List
      </button>

      <div className={styles.tableCard}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: "15px",
          }}
        >
          <div>
            <h2 className={styles.tableTitle}>Package Detail</h2>
          </div>
          <div
            className={
              pkg.isActive
                ? styles.statusBadgeActive
                : styles.statusBadgeInactive
            }
            onClick={() => statusMutation.mutate(!pkg.isActive)}
            style={{ cursor: "pointer" }}
          >
            {pkg.isActive ? (
              <CheckCircle size={14} />
            ) : (
              <AlertCircle size={14} />
            )}
            {pkg.isActive ? "Active" : "Inactive"}
          </div>
        </div>

        <div className={styles.tabNav}>
          {["Package Details", "Location", "Tier", "Services", "Pricing"].map(
            (tab) => (
              <span
                key={tab}
                className={activeTab === tab ? styles.activeTab : ""}
                onClick={() => setActiveTab(tab)}
                style={{
                  cursor: "pointer",
                  padding: "10px 20px",
                  borderBottom:
                    activeTab === tab ? "2px solid #1089cb" : "none",
                  color: activeTab === tab ? "#1089cb" : "#707eae",
                }}
              >
                {tab}
              </span>
            ),
          )}
        </div>

        <div className={styles.contentBody} style={{ padding: "20px 0" }}>
          {activeTab === "Package Details" && <PackageBasicDetails pkg={pkg} />}
          {activeTab === "Location" && <PackageLocations pkg={pkg} />}
          {activeTab === "Tier" && <PackageTiers pkg={pkg} />}
          {activeTab === "Services" && <PackageServices pkg={pkg} />}
          {activeTab === "Pricing" && <PackagePricing pkg={pkg} />}
        </div>
      </div>
    </div>
  );
};

export default PackageDetail;

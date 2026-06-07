import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, CheckCircle, AlertCircle, Stethoscope } from "lucide-react";
import {
  fetchPackageDetail,
  updatePackageStatus,
  fetchPackageDiagnostics,
} from "../../../services/packageServices";
import { toast } from "react-hot-toast";
import styles from "../packageDetail.module.css";
import Loader from "../../../components/UI/Loader/Loader";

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
  const [isDiagnosticsLoading, setIsDiagnosticsLoading] = useState(false);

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

  if (isLoading) return <Loader fullPage={true} text="Loading Package..." />;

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
      <div className={styles.tableCard}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: "4px",
          }}
        >
          <div>
            <h2 className={styles.tableTitle}>Package Detail</h2>
          </div>
        </div>

        <div className={styles.tabNav} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            {["Package Details", "Location", "Tier", "Services", "Pricing"].map(
              (tab) => (
                <span
                  key={tab}
                  className={activeTab === tab ? styles.activeTab : ""}
                  onClick={() => setActiveTab(tab)}
                  style={{
                    cursor: "pointer",
                    padding: "10px 0",
                    marginRight: "24px",
                    borderBottom: activeTab === tab ? "2px solid #1089cb" : "none",
                    color: activeTab === tab ? "#1089cb" : "#707eae",
                  }}
                >
                  {tab}
                </span>
              ),
            )}
          </div>

          <button
            style={{
              padding: "6px 12px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              background: pkg.isActive ? "#f0fdf4" : "#fff7ed",
              color: pkg.isActive ? "#05cd99" : "#f97316",
              border: pkg.isActive ? "1px solid #bbf7d0" : "1px solid #fed7aa",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
            disabled={isDiagnosticsLoading}
            onClick={async () => {
              setIsDiagnosticsLoading(true);
              try {
                const diag = await fetchPackageDiagnostics(id);
                if (diag.isActive === true) {
                  toast.success(`✅ Package is ACTIVE`, { duration: 4000, icon: "🟢" });
                } else {
                  const issues = diag.issues || [];
                  const issueMessages = issues.map(i => i.message).join(" | ");
                  toast.error(
                    issues.length > 0
                      ? `Package is INACTIVE — ${issueMessages}`
                      : `Package is INACTIVE. Please review and activate.`,
                    { duration: 6000 }
                  );
                }
              } catch (e) {
                toast.error("Failed to fetch diagnostics");
              } finally {
                setIsDiagnosticsLoading(false);
              }
            }}
          >
            {isDiagnosticsLoading ? <Loader2 size={13} className="gx-spin" /> : <Stethoscope size={13} />}
            Diagnosis
          </button>
        </div>

        <div className={styles.contentBody} style={{ padding: "4px 0" }}>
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

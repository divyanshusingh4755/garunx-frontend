import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import RelatedPackagePricing from "./components/RelatedPackagePricing";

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

  // --- 🪄 AUTO-ACTIVATION EFFECT ---
  React.useEffect(() => {
    if (pkg && pkg.isActive === false) {
      // Run diagnosis in background whenever package data updates
      fetchPackageDiagnostics(id)
        .then((diag) => {
          if (!diag.isActive) {
            const issues = diag.issues || [];
            const actualIssues = issues.filter(
              (i) => !i.message.toLowerCase().includes("is inactive"),
            );
            if (actualIssues.length === 0) {
              // Background auto-activate
              updatePackageStatus(id, true)
                .then(() => {
                  queryClient.invalidateQueries({ queryKey: ["packageDetail", id] });
                  queryClient.invalidateQueries({ queryKey: ["packages"] });
                  toast.success(
                    `Package "${pkg.name}" is now fully configured and AUTO-ACTIVATED! 🚀`,
                    { duration: 5000, icon: "✨" },
                  );
                })
                .catch(console.error);
            }
          }
        })
        .catch(console.error);
    }
  }, [pkg, id, queryClient]);

  if (isLoading) return <Loader fullPage={true} text="Loading Package..." />;

  if (isError || !pkg)
    return (
      <div className={styles.container}>
        <button onClick={() => navigate("/packages")} className={styles.backBtn}>
          <ArrowLeft size={18} /> Back to List
        </button>
        <div className={styles.tableCard}>
          <h3 style={{ textAlign: "center", padding: "40px", color: "#707EAE" }}>
            Package not found.
          </h3>
        </div>
      </div>
    );

  return (
    <div className={styles.container}>
      <div className={styles.tableCard}>
        <div className={styles.pageHeader}>
          <button type="button" className={styles.backBtn} onClick={() => navigate("/packages")}>
            <ArrowLeft size={18} /> Back to List
          </button>
          <h2 className={styles.tableTitle}>Package Detail</h2>
        </div>

        <div className={styles.tabsHeader}>
          <div className={styles.tabNav}>
            {["Package Details", "Location", "Tier", "Services", "Pricing", "Related Pricing"].map(
              (tab) => (
                <span
                  key={tab}
                  className={activeTab === tab ? styles.activeTab : ""}
                  onClick={() => setActiveTab(tab)}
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
                  // The backend might return an issue saying the package itself is inactive. We ignore that to check real issues.
                  const actualIssues = issues.filter(
                    (i) => !i.message.toLowerCase().includes("is inactive"),
                  );

                  if (actualIssues.length === 0) {
                    try {
                      await updatePackageStatus(id, true);
                      queryClient.invalidateQueries({ queryKey: ["packageDetail", id] });
                      toast.success(`Package has been AUTO-ACTIVATED successfully!`);
                    } catch {
                      toast.error("Auto-activation failed.");
                    }
                  } else {
                    const issueMessages = actualIssues.map((i) => i.message).join(" | ");
                    toast.error(`Package is INACTIVE — ${issueMessages}`, { duration: 6000 });
                  }
                }
              } catch {
                toast.error("Failed to fetch diagnostics");
              } finally {
                setIsDiagnosticsLoading(false);
              }
            }}
          >
            {isDiagnosticsLoading ? (
              <Loader2 size={13} className="gx-spin" />
            ) : (
              <Stethoscope size={13} />
            )}
            Diagnosis
          </button>
        </div>

        <div className={styles.contentBody} style={{ padding: "4px 0" }}>
          {activeTab === "Package Details" && <PackageBasicDetails pkg={pkg} />}
          {activeTab === "Location" && <PackageLocations pkg={pkg} />}
          {activeTab === "Tier" && <PackageTiers pkg={pkg} />}
          {activeTab === "Services" && <PackageServices pkg={pkg} />}
          {activeTab === "Pricing" && <PackagePricing pkg={pkg} />}
          {activeTab === "Related Pricing" && <RelatedPackagePricing pkg={pkg} />}
        </div>
      </div>
    </div>
  );
};

export default PackageDetail;

import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Filter,
  Download,
  X,
  Settings2,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Check,
  AlertTriangle,
  Loader2
} from "lucide-react";
import {
  fetchTiers,
  removeTier,
  updateTier,
  toggleTierStatus,
  updateTierStatusAPI
} from "../../services/tierServices";
import usersStyles from "../Users/users.module.css";
import { exportDataAPI, extractExportId } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import TierForm from "./TierForm";
import RichTextEditor from "../../components/UI/RichTextEditor";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./tier.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Tier Name", key: "name", sortable: true },
  tierReference: { header: "Reference", key: "tierReference", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageTier = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedTier, setSelectedTier] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [tempFilters, setTempFilters] = useState({ status: "" });
  const [appliedFilters, setAppliedFilters] = useState({ status: "" });
  const [activeStatusFilter, setActiveStatusFilter] = useState("All");
  const [quickSearch, setQuickSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Diagnosis Modal states
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [tierToDeactivate, setTierToDeactivate] = useState(null);

  // Debounce Search Logic
  

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "tierReference",
    "isActive",
    "createdAt",
  ]);

  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // --- Fetch Data ---
  const { data, isLoading } = useQuery({
    queryKey: ["tiers", appliedSearch, sortConfig, activeStatusFilter, currentPage],
    queryFn: () =>
      fetchTiers({
        search: appliedSearch || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        isActive:
          activeStatusFilter === "Active"
            ? true
            : activeStatusFilter === "Inactive"
            ? false
            : undefined,
        page: currentPage,
        limit: 10,
      }),
    placeholderData: (previousData) => previousData,
  });

  const tiers = data?.data || data || [];
  const totalPages = data?.pagination?.pages || Math.ceil(tiers.length / 10) || 1;
  const totalItems = data?.pagination?.total || tiers.length;

  // --- Mutations ---
  const deleteMutation = useMutation({
    mutationFn: removeTier,
    onSuccess: () => {
      queryClient.invalidateQueries(["tiers"]);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateTier(selectedTier?._id || selectedTier?._id?.$oid, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["tiers"]);
      const newDoc = updatedData?.data || updatedData;
      setSelectedTier(newDoc);
      setEditingField(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateTierStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries(["tiers"]);
    },
  });

  // --- Handlers ---
  const handleEdit = (tier) => {
    setSelectedTier(tier);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedTier(null);
    setEditingField(null);
  };

  const handleInlineUpdate = (key) => {
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      ...selectedTier,
      [key]: editValue
    };

    // Auto-update reference if name is changed (pattern-matched with Category/Add flow)
    if (key === "name") {
      payload.tierReference = editValue.trim().toUpperCase().replace(/\s+/g, '_') + "_PLAN";
    }

    updateMutation.mutate(payload);
  };

  const handleExport = () => {
    exportDataAPI("/tier/export", { tierIds: tiers.map(extractExportId).filter(Boolean) }, "Tiers_Report");
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS).filter(key => visibleKeys.includes(key)).forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "_id") {
        config.render = (row) => (
          <span className={commonStyles.cellText}>
            {(row._id?.$oid || row._id || "").slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "name") {
        config.render = (row) => (
          <span
            className={usersStyles.clickableName}
            onClick={() => handleEdit(row)}
          >
            {row.name}
          </span>
        );
      } else if (key === "isActive") {
        config.render = (row) => (
          <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
            {row.isActive ? "Active" : "Inactive"}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => (
          <span className={commonStyles.cellDate}>
            {row.createdAt ? new Date(row.createdAt).toLocaleDateString("en-GB") : "N/A"}
          </span>
        );
      } else {
        config.render = (row) => (
          <span className={commonStyles.cellText}>
            {row[key]}
          </span>
        );
      }

      cols.push(config);
    });

    cols.push({
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button
            className={commonStyles.editBtn}
            onClick={() => handleEdit(row)}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            onClick={async () => {
              const id = row._id?.$oid || row._id;
              if (row.isActive) {
                // Deactivating -> Needs diagnosis
                setTierToDeactivate(row);
                setIsCheckingDiagnosis(true);
                try {
                  const res = await updateTierStatusAPI(id, { status: false, isActive: false, confirmed: false }, true);
                  setDiagnosisData(res.data || res);
                  setDiagnosisModalOpen(true);
                } catch (err) {
                  console.error("Diagnosis failed", err);
                } finally {
                  setIsCheckingDiagnosis(false);
                }
              } else {
                // Activating -> Direct confirm
                if (window.confirm("Are you sure you want to activate this tier?")) {
                  statusMutation.mutate({ id, payload: { status: true, isActive: true, confirmed: true } });
                }
              }
            }}
            disabled={isCheckingDiagnosis && tierToDeactivate && (tierToDeactivate._id?.$oid || tierToDeactivate._id) === (row._id?.$oid || row._id)}
            title={row.isActive ? "Deactivate" : "Activate"}
          >
            {isCheckingDiagnosis && tierToDeactivate && (tierToDeactivate._id?.$oid || tierToDeactivate._id) === (row._id?.$oid || row._id) ? (
              <Loader2 size={16} className={usersStyles.spin} color="#ee5d50" />
            ) : row.isActive ? (
              <Trash2 size={16} />
            ) : (
              <UserCheck size={16} color="#1089CB" />
            )}
          </button>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, queryClient]);

  if (view === "detail" && selectedTier) {
    return (
      <div className={commonStyles.pageContainer}>
        <div className={commonStyles.card}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button
              onClick={handleBackToList}
              className={commonStyles.backBtn}
            >
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={commonStyles.title}>Tier Detail</h2>
          </div>

          <div className={commonStyles.tabs}>
            <span className={commonStyles.tabActive}>Details</span>
          </div>

          <div>
            <div className={locationStyles.detailsGridContainer} style={{ padding: "0 25px" }}>
              {[
                { label: "Tier Name", key: "name", value: selectedTier.name },
                { label: "Tier Reference", key: "tierReference", value: selectedTier.tierReference },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
                          <input
                            className={locationStyles.inlineInput}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            autoFocus
                            onKeyDown={(e) => e.key === "Enter" && handleInlineUpdate(field.key)}
                          />
                          <Check
                            size={16}
                            className={locationStyles.saveIcon}
                            onClick={() => handleInlineUpdate(field.key)}
                          />
                          <X
                            size={16}
                            className={locationStyles.cancelIcon}
                            onClick={() => setEditingField(null)}
                          />
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon}>
                          <span className={locationStyles.fieldValue}>
                            {field.value || "---"}
                          </span>
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            onClick={() => {
                              setEditingField(field.key);
                              setEditValue(selectedTier[field.key]);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={commonStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading Tiers..." />}

      <div className={commonStyles.header}>
        <h2 className={commonStyles.title}>Tier Management</h2>

        <div className={commonStyles.actions}>
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Search tiers..."
              className={commonStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedFilters((prev) => ({ ...prev, search: quickSearch }));
                  if (typeof setTempFilters === 'function') setTempFilters((prev) => ({ ...prev, search: quickSearch }));
                  if (typeof setPage === 'function') setPage(1);
                  if (typeof setCurrentPage === 'function') setCurrentPage(1);
                }
              }}
            />
          </div>

          <div className={commonStyles.relative}>
            <button className={commonStyles.secondaryBtn} onClick={() => setShowFilters(!showFilters)}>
              <Filter size={14} /> Filter
            </button>
            {showFilters && (
              <>
                <div className={commonStyles.invisibleOverlay} onClick={() => setShowFilters(false)} />
                <div className={commonStyles.filterPopup}>
                  <div className={commonStyles.popupHeader}>
                    <span>Advanced Filters</span>
                    <X size={14} onClick={() => setShowFilters(false)} className={commonStyles.cursorPointer} />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Status</label>
                      <select value={tempFilters.status} onChange={(e) => setTempFilters({ ...tempFilters, status: e.target.value })}>
                        <option value="">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                  <div className={commonStyles.popupFooter}>
                    <button className={commonStyles.resetBtn} onClick={handleResetFilters}>Reset</button>
                    <button className={commonStyles.applyBtn} onClick={handleApplyFilters}>Apply</button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={commonStyles.secondaryBtn} onClick={handleExport}>
            <Download size={14} /> Export
          </button>

          <div className={commonStyles.columnManagerContainer}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={14} /> Settings
            </button>

            {showColManager && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowColManager(false)}
                />
                <div className={commonStyles.colDropdown}>
                  <div className={commonStyles.popupHeader}>
                    <span>Manage Columns</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowColManager(false)}
                    />
                  </div>
                  <div className={commonStyles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={commonStyles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() =>
                            setVisibleKeys((prev) =>
                              prev.includes(key)
                                ? prev.filter((k) => k !== key)
                                : [...prev, key]
                            )
                          }
                        />
                        {MASTER_COLUMN_CONFIGS[key].header}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            className={commonStyles.primaryBtn}
            onClick={() => {
              setSelectedTier(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> Add Tier
          </button>
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatusFilter === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatusFilter(s);
              setCurrentPage(1);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
          <Table
            columns={dynamicColumns}
            data={tiers}
            sortConfig={sortConfig}
            onSort={(key) =>
              setSortConfig((prev) => ({
                key,
                direction:
                  prev.key === key && prev.direction === "asc" ? "desc" : "asc",
              }))
            }
          />
        </div>
      </div>

      {totalPages >= 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={data?.total || tiers.length}
          onPageChange={setCurrentPage}
          itemName="tiers"
        />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedTier(null);
        }}
        title={selectedTier ? "Edit Tier" : "Add New Tier"}
      >
        <TierForm
          editData={selectedTier}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedTier(null);
          }}
          onSuccess={() => queryClient.invalidateQueries(["tiers"])}
        />
      </Modal>

      {/* Diagnosis Modal */}
      {diagnosisModalOpen && tierToDeactivate && (
        <Modal
          isOpen={diagnosisModalOpen}
          onClose={() => setDiagnosisModalOpen(false)}
          title="Deactivation Impact Analysis"
        >
          <div style={{ padding: "16px 24px", maxWidth: "650px", width: "100%" }}>
            <div style={{ display: "flex", gap: "16px", marginBottom: "20px", alignItems: "flex-start", background: "#fef2f2", padding: "16px", borderRadius: "12px", border: "1px solid #fee2e2" }}>
              <div style={{ background: "#fee2e2", padding: "10px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <AlertTriangle size={24} color="#ef4444" />
              </div>
              <div>
                <h3 style={{ color: "#b91c1c", fontSize: "16px", margin: 0, fontWeight: 600 }}>
                  Warning: Action Required
                </h3>
                <p style={{ color: "#991b1b", fontSize: "14px", margin: "4px 0 0 0" }}>
                  Deactivating this tier will affect other dependent records. Please review the impact below.
                </p>
              </div>
            </div>
            
            <div style={{ background: "#f8fafc", padding: "20px", borderRadius: "12px", marginBottom: "24px", border: "1px solid #e2e8f0", maxHeight: "400px", overflowY: "auto" }}>
              <h4 style={{ fontSize: "15px", fontWeight: 600, color: "#334155", marginBottom: "16px", paddingBottom: "10px", borderBottom: "1px solid #e2e8f0" }}>
                Dependency Impact Analysis
              </h4>
              
              {diagnosisData ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {Object.entries(diagnosisData)
                    .filter(([k]) => k !== 'success' && k !== 'message' && k !== 'status')
                    .map(([key, val]) => {
                      const lowerKey = key.toLowerCase();
                      if (lowerKey.includes("count")) return null;
                      
                      const renderItem = (item) => {
                        if (typeof item === 'string' || typeof item === 'number') return item;
                        if (typeof item === 'object' && item !== null) {
                          return item.name || item.title || item.firstName || item.serviceName || item.packageName || item.tierName || item.city || item.location || item._id || JSON.stringify(item);
                        }
                        return String(item);
                      };

                      let hasContent = false;
                      if (Array.isArray(val)) {
                         hasContent = val.length > 0;
                      } else if (typeof val === 'object' && val !== null) {
                         const objEntries = Object.entries(val).filter(([subKey]) => !subKey.toLowerCase().includes("count"));
                         hasContent = objEntries.some(([subKey, subVal]) => {
                           if (Array.isArray(subVal)) return subVal.length > 0;
                           return !!subVal;
                         });
                      }
                      if (!hasContent) return null;

                      return (
                    <div key={key} style={{ background: "#fff", padding: "12px 16px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
                      <div style={{ fontWeight: 600, color: "#475569", textTransform: "capitalize", marginBottom: Array.isArray(val) || typeof val === 'object' ? "8px" : "0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span>{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                        {!Array.isArray(val) && typeof val !== 'object' && (
                           <span style={{ color: "#ef4444", fontWeight: 700, background: "#fef2f2", padding: "2px 8px", borderRadius: "12px", fontSize: "13px" }}>{String(val)}</span>
                        )}
                      </div>
                      
                      {(Array.isArray(val) || typeof val === 'object') && val !== null && (
                        <div style={{ padding: "10px", background: "#f1f5f9", borderRadius: "6px", fontSize: "13px", color: "#334155" }}>
                           {Array.isArray(val) ? (
                             val.length > 0 ? (
                               <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                 {val.map((item, i) => (
                                   <li key={i} style={{ marginBottom: "4px", wordBreak: "break-word" }}>{renderItem(item)}</li>
                                 ))}
                               </ul>
                             ) : (
                               <span style={{ color: "#94a3b8", fontStyle: "italic" }}>None</span>
                             )
                           ) : (
                             <ul style={{ margin: 0, paddingLeft: "16px" }}>
                               {Object.entries(val).map(([subKey, subVal]) => {
                                 const lk = subKey.toLowerCase();
                                 if (lk.includes("count")) return null;
                                 
                                 if (Array.isArray(subVal)) {
                                   if (subVal.length === 0) return null;
                                   return (
                                     <li key={subKey} style={{ marginBottom: "8px" }}>
                                        <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong>
                                        <ul style={{ margin: "4px 0 0 0", paddingLeft: "16px" }}>
                                          {subVal.map((item, i) => (
                                            <li key={i} style={{ marginBottom: "2px", wordBreak: "break-word" }}>{renderItem(item)}</li>
                                          ))}
                                        </ul>
                                     </li>
                                   );
                                 }
                                 return (
                                   <li key={subKey} style={{ marginBottom: "4px", wordBreak: "break-word" }}>
                                     <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong> {renderItem(subVal)}
                                   </li>
                                 );
                               })}
                             </ul>
                           )}
                        </div>
                      )}
                    </div>
                  );
                  })}
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "center", padding: "20px" }}>
                  <Loader2 className={usersStyles.spin} size={24} color="#94a3b8" />
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", borderTop: "1px solid #e2e8f0", paddingTop: "16px" }}>
              <button
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#475569",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
                onClick={() => setDiagnosisModalOpen(false)}
              >
                Cancel
              </button>
              <button
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "none",
                  background: (!diagnosisData) ? "#fca5a5" : "#ef4444",
                  color: "#fff",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}
                disabled={!diagnosisData || isCheckingDiagnosis}
                onClick={async () => {
                  try {
                    const id = tierToDeactivate._id?.$oid || tierToDeactivate._id;
                    await updateTierStatusAPI(id, { status: false, isActive: false, confirmed: true }, false);
                    queryClient.invalidateQueries(["tiers"]);
                    setDiagnosisModalOpen(false);
                  } catch (err) {
                    console.error("Deactivation failed", err);
                  }
                }}
              >
                {isCheckingDiagnosis ? <Loader2 size={18} className={usersStyles.spin} /> : "Proceed with Deactivation"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ManageTier;

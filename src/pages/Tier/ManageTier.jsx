import PermissionGuard from "../../components/RBAC/PermissionGuard";
import listing from "../../styles/listing.module.css";
import axiosInstance from "../../api/axiosInstance";
import { useNavigate } from "react-router-dom";
import React, { useCallback, useState, useMemo } from "react";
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
  Loader2,
} from "lucide-react";
import { updateTierStatusAPI } from "../../services/tierServices";
import usersStyles from "../Users/users.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import TierForm from "./TierForm";
import RichTextEditor from "../../components/UI/RichTextEditor";
import Pagination from "../../components/UI/Pagination/Pagination";
import commonStyles from "../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Tier Name", key: "name", sortable: true },
  tierReference: { header: "Reference", key: "tierReference", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageTier = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [selectedTier, setSelectedTier] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [tempFilters, setTempFilters] = useState({ status: "" });
  const [activeStatusFilter, setActiveStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const {
    search: quickSearch,
    debouncedSearch: appliedSearch,
    setSearch: setQuickSearch,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: () => {
      setCurrentPage(1);
    },
  });

  // Diagnosis Modal states
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [tierToDeactivate, setTierToDeactivate] = useState(null);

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
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["tiers", appliedSearch, sortConfig, activeStatusFilter, currentPage],
    queryFn: async () => {
      const fetchPage = (page) =>
        axiosInstance
          .get("/tier/admin", {
            params: {
              searchTerm: appliedSearch || undefined,
              sortBy: sortConfig.key,
              sortOrder: sortConfig.direction,
              isActive:
                activeStatusFilter === "Active"
                  ? true
                  : activeStatusFilter === "Inactive"
                    ? false
                    : undefined,
              page,
              limit: 17,
            },
          })
          .then(({ data }) => data);
      const response = await fetchPage(currentPage);
      const pageCount = Math.max(1, response?.totalPages ?? 1);
      return currentPage > pageCount ? fetchPage(pageCount) : response;
    },
  });

  const tiers = data?.data || data || [];
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const pageToShow = Math.min(currentPage, totalPages);
  const totalItems = data?.total ?? 0;

  // --- Mutations ---
  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateTierStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tiers"] });
    },
  });

  // --- Handlers ---
  const handleEdit = useCallback(
    (tier) => {
      const id = tier?._id?.$oid || tier?._id;
      if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) {
        toast.error("Invalid tier ID");
        return;
      }
      navigate(`/tiers/${id}`);
    },
    [navigate],
  );

  const handleApplyFilters = () => {
    setActiveStatusFilter(tempFilters.status || "All");
    submitSearch(quickSearch);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    setTempFilters({ status: "" });
    setActiveStatusFilter("All");
    clearSearch();
    setCurrentPage(1);
    setShowFilters(false);
  };

  const selection = useListingSelection(
    tiers,
    JSON.stringify([pageToShow, activeStatusFilter, appliedSearch, sortConfig]),
    isLoading || isFetching || isError,
  );
  const handleExport = () => selection.runExport("/tier/export", "tierIds", "Tiers_Report");

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS)
      .filter((key) => visibleKeys.includes(key))
      .forEach((key) => {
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
            <span className={usersStyles.clickableName} onClick={() => handleEdit(row)}>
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
          config.render = (row) => <span className={commonStyles.cellText}>{row[key]}</span>;
        }

        cols.push(config);
      });

    cols.push({
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button className={commonStyles.editBtn} onClick={() => handleEdit(row)} title="Edit">
            <Pencil size={16} />
          </button>
          <PermissionGuard capability="tier.status">
            <button
              className={commonStyles.deleteBtn}
              onClick={async () => {
                const id = row._id?.$oid || row._id;
                if (row.isActive) {
                  // Deactivating -> Needs diagnosis
                  setTierToDeactivate(row);
                  setIsCheckingDiagnosis(true);
                  try {
                    const res = await updateTierStatusAPI(
                      id,
                      { status: false, isActive: false, confirmed: false },
                      true,
                    );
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
                    statusMutation.mutate({
                      id,
                      payload: { status: true, isActive: true, confirmed: true },
                    });
                  }
                }
              }}
              disabled={
                isCheckingDiagnosis &&
                tierToDeactivate &&
                (tierToDeactivate._id?.$oid || tierToDeactivate._id) === (row._id?.$oid || row._id)
              }
              title={row.isActive ? "Deactivate" : "Activate"}
            >
              {isCheckingDiagnosis &&
              tierToDeactivate &&
              (tierToDeactivate._id?.$oid || tierToDeactivate._id) ===
                (row._id?.$oid || row._id) ? (
                <Loader2 size={16} className={usersStyles.spin} color="#ee5d50" />
              ) : row.isActive ? (
                <Trash2 size={16} />
              ) : (
                <UserCheck size={16} color="#1089CB" />
              )}
            </button>
          </PermissionGuard>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, handleEdit, isCheckingDiagnosis, tierToDeactivate, statusMutation]);

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {isLoading && <Loader fullPage={true} text="Loading Tiers..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Tier Management</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search tiers"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={14} /> Filter
            </button>
            {showFilters && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowFilters(false)}
                />
                <div className={`${commonStyles.filterPopup} ${listing.filterPopup}`}>
                  <div className={commonStyles.popupHeader}>
                    <span>Advanced Filters</span>
                    <X
                      size={14}
                      onClick={() => setShowFilters(false)}
                      className={commonStyles.cursorPointer}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Status</label>
                      <select
                        value={tempFilters.status}
                        onChange={(e) => setTempFilters({ ...tempFilters, status: e.target.value })}
                      >
                        <option value="">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                  <div className={commonStyles.popupFooter}>
                    <button className={commonStyles.resetBtn} onClick={handleResetFilters}>
                      Reset
                    </button>
                    <button className={commonStyles.applyBtn} onClick={handleApplyFilters}>
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <PermissionGuard capability="tier.export">
            <button
              className={commonStyles.secondaryBtn}
              onClick={handleExport}
              disabled={selection.disabled}
              title="Select records to export"
            >
              <Download size={14} /> {selection.label}
            </button>
          </PermissionGuard>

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
                <div className={`${commonStyles.colDropdown} ${listing.columnPopup}`}>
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
                              prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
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

          <PermissionGuard capability="tier.create">
            <button
              className={commonStyles.primaryBtn}
              onClick={() => {
                setSelectedTier(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={16} /> Add Tier
            </button>
          </PermissionGuard>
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

      <div className={`${commonStyles.card} ${listing.card}`}>
        {isError && (
          <div className={listing.errorState}>
            Unable to load records.{" "}
            <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>
              Retry
            </button>
          </div>
        )}
        <div className={`${listing.tableScroll} ${listing.selectionTable}`}>
          <Table
            columns={[selection.column, ...dynamicColumns]}
            loading={isLoading}
            data={tiers}
            sortConfig={sortConfig}
            onSort={(key) => {
              setCurrentPage(1);
              setSortConfig((prev) => ({
                key,
                direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
              }));
            }}
          />
        </div>

        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              itemName="tiers"
            />
          </div>
        )}
      </div>

      <PermissionGuard capability={selectedTier ? "tier.update" : "tier.create"}>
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
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ["tiers"] })}
          />
        </Modal>
      </PermissionGuard>

      {/* Diagnosis Modal */}
      {diagnosisModalOpen && tierToDeactivate && (
        <PermissionGuard capability="tier.status">
          <Modal
            isOpen={diagnosisModalOpen}
            onClose={() => setDiagnosisModalOpen(false)}
            title="Deactivation Impact Analysis"
          >
            <div style={{ padding: "16px 24px", maxWidth: "650px", width: "100%" }}>
              <div
                style={{
                  display: "flex",
                  gap: "16px",
                  marginBottom: "20px",
                  alignItems: "flex-start",
                  background: "#fef2f2",
                  padding: "16px",
                  borderRadius: "12px",
                  border: "1px solid #fee2e2",
                }}
              >
                <div
                  style={{
                    background: "#fee2e2",
                    padding: "10px",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AlertTriangle size={24} color="#ef4444" />
                </div>
                <div>
                  <h3 style={{ color: "#b91c1c", fontSize: "16px", margin: 0, fontWeight: 600 }}>
                    Warning: Action Required
                  </h3>
                  <p style={{ color: "#991b1b", fontSize: "14px", margin: "4px 0 0 0" }}>
                    Deactivating this tier will affect other dependent records. Please review the
                    impact below.
                  </p>
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: "20px",
                  borderRadius: "12px",
                  marginBottom: "24px",
                  border: "1px solid #e2e8f0",
                  maxHeight: "400px",
                  overflowY: "auto",
                }}
              >
                <h4
                  style={{
                    fontSize: "15px",
                    fontWeight: 600,
                    color: "#334155",
                    marginBottom: "16px",
                    paddingBottom: "10px",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  Dependency Impact Analysis
                </h4>

                {diagnosisData ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {Object.entries(diagnosisData)
                      .filter(([k]) => k !== "success" && k !== "message" && k !== "status")
                      .map(([key, val]) => {
                        const lowerKey = key.toLowerCase();
                        if (lowerKey.includes("count")) return null;

                        const renderItem = (item) => {
                          if (typeof item === "string" || typeof item === "number") return item;
                          if (typeof item === "object" && item !== null) {
                            return (
                              item.name ||
                              item.title ||
                              item.firstName ||
                              item.serviceName ||
                              item.packageName ||
                              item.tierName ||
                              item.city ||
                              item.location ||
                              item._id ||
                              JSON.stringify(item)
                            );
                          }
                          return String(item);
                        };

                        let hasContent = false;
                        if (Array.isArray(val)) {
                          hasContent = val.length > 0;
                        } else if (typeof val === "object" && val !== null) {
                          const objEntries = Object.entries(val).filter(
                            ([subKey]) => !subKey.toLowerCase().includes("count"),
                          );
                          hasContent = objEntries.some(([, subVal]) => {
                            if (Array.isArray(subVal)) return subVal.length > 0;
                            return !!subVal;
                          });
                        }
                        if (!hasContent) return null;

                        return (
                          <div
                            key={key}
                            style={{
                              background: "#fff",
                              padding: "12px 16px",
                              borderRadius: "8px",
                              border: "1px solid #cbd5e1",
                            }}
                          >
                            <div
                              style={{
                                fontWeight: 600,
                                color: "#475569",
                                textTransform: "capitalize",
                                marginBottom:
                                  Array.isArray(val) || typeof val === "object" ? "8px" : "0",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                              }}
                            >
                              <span>{key.replace(/([A-Z])/g, " $1").trim()}</span>
                              {!Array.isArray(val) && typeof val !== "object" && (
                                <span
                                  style={{
                                    color: "#ef4444",
                                    fontWeight: 700,
                                    background: "#fef2f2",
                                    padding: "2px 8px",
                                    borderRadius: "12px",
                                    fontSize: "13px",
                                  }}
                                >
                                  {String(val)}
                                </span>
                              )}
                            </div>

                            {(Array.isArray(val) || typeof val === "object") && val !== null && (
                              <div
                                style={{
                                  padding: "10px",
                                  background: "#f1f5f9",
                                  borderRadius: "6px",
                                  fontSize: "13px",
                                  color: "#334155",
                                }}
                              >
                                {Array.isArray(val) ? (
                                  val.length > 0 ? (
                                    <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                      {val.map((item, i) => (
                                        <li
                                          key={i}
                                          style={{ marginBottom: "4px", wordBreak: "break-word" }}
                                        >
                                          {renderItem(item)}
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                                      None
                                    </span>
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
                                            <strong
                                              style={{
                                                textTransform: "capitalize",
                                                color: "#475569",
                                              }}
                                            >
                                              {subKey.replace(/([A-Z])/g, " $1").trim()}:
                                            </strong>
                                            <ul
                                              style={{ margin: "4px 0 0 0", paddingLeft: "16px" }}
                                            >
                                              {subVal.map((item, i) => (
                                                <li
                                                  key={i}
                                                  style={{
                                                    marginBottom: "2px",
                                                    wordBreak: "break-word",
                                                  }}
                                                >
                                                  {renderItem(item)}
                                                </li>
                                              ))}
                                            </ul>
                                          </li>
                                        );
                                      }
                                      return (
                                        <li
                                          key={subKey}
                                          style={{ marginBottom: "4px", wordBreak: "break-word" }}
                                        >
                                          <strong
                                            style={{
                                              textTransform: "capitalize",
                                              color: "#475569",
                                            }}
                                          >
                                            {subKey.replace(/([A-Z])/g, " $1").trim()}:
                                          </strong>{" "}
                                          {renderItem(subVal)}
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

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  borderTop: "1px solid #e2e8f0",
                  paddingTop: "16px",
                }}
              >
                <button
                  style={{
                    padding: "8px 16px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#fff",
                    color: "#475569",
                    fontWeight: 600,
                    cursor: "pointer",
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
                    background: !diagnosisData ? "#fca5a5" : "#ef4444",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                  disabled={!diagnosisData || isCheckingDiagnosis}
                  onClick={async () => {
                    try {
                      const id = tierToDeactivate._id?.$oid || tierToDeactivate._id;
                      await updateTierStatusAPI(
                        id,
                        { status: false, isActive: false, confirmed: true },
                        false,
                      );
                      queryClient.invalidateQueries({ queryKey: ["tiers"] });
                      setDiagnosisModalOpen(false);
                    } catch (err) {
                      console.error("Deactivation failed", err);
                    }
                  }}
                >
                  {isCheckingDiagnosis ? (
                    <Loader2 size={18} className={usersStyles.spin} />
                  ) : (
                    "Proceed with Deactivation"
                  )}
                </button>
              </div>
            </div>
          </Modal>
        </PermissionGuard>
      )}
    </div>
  );
};

export default ManageTier;

import PermissionGuard from "../../components/RBAC/PermissionGuard";
import listing from "../../styles/listing.module.css";
import axiosInstance from "../../api/axiosInstance";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { updateLocationStatusAPI } from "../../services/locationServices";
import usersStyles from "../Users/users.module.css";
import {
  Plus,
  Search,
  Download,
  Filter,
  X,
  Settings2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  AlertTriangle,
  CheckCircle,
  Loader2,
} from "lucide-react";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import AddLocation from "./Location";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./locationList.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const getRowId = (r) => {
  if (!r) return null;
  const rawId = r.id || r._id;
  return typeof rawId === "object" ? rawId.$oid || rawId.toString() : rawId;
};

const MASTER_COLUMN_CONFIGS = {
  name: {
    header: "Name",
    key: "name",
    sortable: true,
    width: "200px",
    minWidth: "150px",
    render: (row) => (
      <div
        style={{
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          maxWidth: "200px",
        }}
        title={row.name}
      >
        {row.name}
      </div>
    ),
  },
  _id: { header: "ID", key: "_id", width: "100px" },
  fullAddress: {
    header: "Address",
    key: "fullAddress",
    width: "300px",
    minWidth: "200px",
    render: (row) => (
      <div
        style={{
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          maxWidth: "300px",
        }}
        title={row.fullAddress}
      >
        {row.fullAddress}
      </div>
    ),
  },
  pincode: { header: "Pincode", key: "pincode", width: "100px" },
  city: {
    header: "City",
    key: "city",
    width: "200px",
    render: (row) => (
      <div
        style={{
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          maxWidth: "200px",
        }}
        title={row.city}
      >
        {row.city}
      </div>
    ),
  },
  state: {
    header: "State",
    key: "state",
    width: "200px",
    render: (row) => (
      <div
        style={{
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          maxWidth: "200px",
        }}
        title={row.state}
      >
        {row.state}
      </div>
    ),
  },
  status: { header: "Status", key: "status", width: "120px" },
};

const LocationList = () => {
  const queryClient = useQueryClient();

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeStatus, setActiveStatus] = useState("All");

  // Diagnosis Modal states
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [locationToDeactivate, setLocationToDeactivate] = useState(null);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "fullAddress",
    "pincode",
    "city",
    "state",
    "status",
  ]);
  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // API Filter States
  const [tempFilters, setTempFilters] = useState({
    cityFilter: "",
    pincodeFilter: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    cityFilter: "",
    pincodeFilter: "",
  });

  const {
    search: quickSearch,
    setSearch: setQuickSearch,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: (value) => {
      setAppliedFilters((previous) => ({ ...previous, searchTerm: value }));
      setCurrentPage(1);
    },
  });

  // --- Step 2: useQuery Update Karein ---
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["locations", appliedFilters, sortConfig, currentPage, activeStatus],
    queryFn: () =>
      axiosInstance
        .get("/location/admin", {
          params: {
            searchTerm: appliedFilters.searchTerm || undefined,
            cityIdFilter: appliedFilters.cityFilter || undefined,
            pincodeFilter: appliedFilters.pincodeFilter || undefined,
            sortBy: sortConfig.key,
            sortOrder: sortConfig.direction,
            page: currentPage,
            limit: 17,
            isActive:
              activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
          },
        })
        .then(({ data }) => ({
          ...data,
          data: data.data.map((row) => ({
            ...row,
            cityId: row.city?.id,
            stateId: row.state?.id,
            city: row.city?.name,
            state: row.state?.name,
          })),
        })),
  });

  const totalPages = data?.totalPages || 1; // API se total pages nikaalein
  useEffect(() => {
    if (!isLoading && currentPage > totalPages) setCurrentPage(totalPages);
  }, [isLoading, currentPage, totalPages]);

  const locations = useMemo(() => {
    const list = data?.data || data || [];
    if (!Array.isArray(list)) return [];
    if (activeStatus === "Active") {
      return list.filter((l) => l.status !== false && l.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((l) => l.status === false || l.isActive === false);
    }
    return list;
  }, [data, activeStatus]);

  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateLocationStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["locations"] });
      setDiagnosisModalOpen(false);
    },
  });

  const { mutate: mutateStatus } = statusMutation;

  const handleToggleStatus = useCallback(
    async (row) => {
      const rawId = row.id || row._id;
      const locId = typeof rawId === "object" ? rawId.$oid || rawId.toString() : rawId;
      const isRowActive = row.status !== false && row.isActive !== false;

      if (isRowActive) {
        // Deactivating -> Needs diagnosis first
        try {
          setLocationToDeactivate(row);
          setIsCheckingDiagnosis(true);
          const res = await updateLocationStatusAPI(
            locId,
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
        // Activating -> direct confirmation
        if (window.confirm("Are you sure you want to activate this location?")) {
          mutateStatus({ id: locId, payload: { status: true, isActive: true, confirmed: true } });
        }
      }
    },
    [mutateStatus],
  );

  const handleApplyFilters = () => {
    const searchTerm = quickSearch.trim();
    submitSearch(searchTerm);
    setAppliedFilters((previous) => ({
      ...previous,
      searchTerm,
      cityFilter: tempFilters.cityFilter,
      pincodeFilter: tempFilters.pincodeFilter,
    }));
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    clearSearch();
    setTempFilters({
      cityFilter: "",
      pincodeFilter: "",
    });
    setAppliedFilters((previous) => ({
      ...previous,
      searchTerm: "",
      cityFilter: "",
      pincodeFilter: "",
    }));
    setCurrentPage(1);
    setShowFilters(false);
  };

  // Handlers
  const updateSort = useCallback((key) => {
    setCurrentPage(1);
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const selection = useListingSelection(
    locations,
    JSON.stringify([currentPage, activeStatus, appliedFilters, sortConfig]),
    isLoading || isFetching || isError,
  );
  const handleExport = () =>
    selection.runExport("/location/export-locations", "locationIds", "Locations_Report");

  // Memoized Dynamic Columns
  const dynamicColumns = useMemo(() => {
    // 1. Pehle Select Checkbox column (Hamesha rahega)
    const cols = [];

    // 2. Visible Keys ke basis par columns add karein
    Object.keys(MASTER_COLUMN_CONFIGS).forEach((key) => {
      if (!visibleKeys.includes(key)) return; // Skip if not visible

      // Master config se uthao ya fallback banao
      const config = MASTER_COLUMN_CONFIGS[key]
        ? { ...MASTER_COLUMN_CONFIGS[key] }
        : { header: key.toUpperCase(), key: key };

      // Custom Renders check karein
      if (key === "name") {
        config.render = (row) => {
          return (
            <span
              className={styles.locationNameLink}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                // Extremely aggressive ID extraction
                const rawId = row.id || row._id;
                const finalId = typeof rawId === "object" ? rawId.$oid || rawId.toString() : rawId;

                if (finalId && finalId !== "[object Object]") {
                  window.location.href = `/locations/${finalId}`;
                } else {
                  alert(`ID Error! row.id: ${row.id}, row._id: ${JSON.stringify(row._id)}`);
                }
              }}
            >
              {row.name || "N/A"}
            </span>
          );
        };
      } else if (key === "_id") {
        config.render = (row) => (
          <span className={commonStyles.cellText}>
            {(row.id || row._id?.$oid || row._id || "").toString().slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => (
          <span>{row.createdAt ? new Date(row.createdAt).toLocaleDateString("en-GB") : "N/A"}</span>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const isRowActive = row.status !== false && row.isActive !== false;
          return (
            <span className={isRowActive ? usersStyles.statusActive : usersStyles.statusInactive}>
              {isRowActive ? "Active" : "Inactive"}
            </span>
          );
        };
      }

      cols.push(config);
    });

    // 3. Last mein Actions column (Hamesha rahega)
    cols.push({
      header: "Actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <PermissionGuard capability="location.status">
            <button
              className={commonStyles.deleteBtn}
              title={row.status !== false ? "Deactivate" : "Activate"}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleToggleStatus(row);
              }}
              disabled={
                isCheckingDiagnosis &&
                locationToDeactivate &&
                getRowId(locationToDeactivate) === getRowId(row)
              }
            >
              {isCheckingDiagnosis &&
              locationToDeactivate &&
              getRowId(locationToDeactivate) === getRowId(row) ? (
                <Loader2 size={16} className="gx-spin" color="#ee5d50" />
              ) : row.status !== false && row.isActive !== false ? (
                <Trash2 size={16} />
              ) : (
                <UserCheck size={16} color="#1089CB" />
              )}
            </button>
          </PermissionGuard>
        </div>
      ),
    });

    return cols;
  }, [visibleKeys, handleToggleStatus, isCheckingDiagnosis, locationToDeactivate]);

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {isLoading && <Loader fullPage={true} text="Loading Locations..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Location</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          {/* Search Bar grouped with buttons */}
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search locations"
            className={listing.search}
          />

          {/* Filter Button Component */}
          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={14} /> Filter
              {(appliedFilters.status || appliedFilters.searchTerm) && (
                <span className={styles.activeFilterDot}></span>
              )}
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
                      <label>Pincode</label>
                      <input
                        placeholder="Filter by pincode"
                        value={tempFilters.pincodeFilter}
                        onChange={(e) =>
                          setTempFilters({
                            ...tempFilters,
                            pincodeFilter: e.target.value,
                          })
                        }
                      />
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

          {/* 3. Export Button */}
          <PermissionGuard capabilities={["location.read", "location.export"]} match="ALL">
            <button
              className={commonStyles.secondaryBtn}
              onClick={handleExport}
              disabled={selection.disabled}
              title="Select records to export"
            >
              <Download size={14} /> {selection.label}
            </button>
          </PermissionGuard>

          {/* 4. Column Manager with Outside Click */}
          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={14} /> Settings
            </button>

            {showColManager && (
              <>
                {/* Invisible Overlay for Outside Click */}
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

          {/* 5. Add New Location Button */}
          <PermissionGuard capability="location.create">
            <button className={commonStyles.primaryBtn} onClick={() => setIsModalOpen(true)}>
              <Plus size={16} /> Add Location
            </button>
          </PermissionGuard>
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatus(s);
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
            data={locations}
            sortConfig={sortConfig}
            onSort={updateSort}
          />
        </div>
        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={data?.total ?? locations.length}
              onPageChange={setCurrentPage}
              itemName="locations"
            />
          </div>
        )}
      </div>
      {diagnosisModalOpen && locationToDeactivate && (
        <PermissionGuard capability="location.status">
          <Modal
            isOpen={true}
            onClose={() => setDiagnosisModalOpen(false)}
            title="Deactivate Location Confirmation"
          >
            <div style={{ padding: "24px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  marginBottom: "20px",
                  background: "#fef2f2",
                  padding: "16px",
                  borderRadius: "10px",
                  border: "1px solid #fecaca",
                }}
              >
                <div style={{ background: "#fee2e2", padding: "8px", borderRadius: "50%" }}>
                  <AlertTriangle size={24} color="#ef4444" />
                </div>
                <div>
                  <h3 style={{ color: "#b91c1c", fontSize: "16px", margin: 0, fontWeight: 600 }}>
                    Warning: Action Required
                  </h3>
                  <p style={{ color: "#991b1b", fontSize: "14px", margin: "4px 0 0 0" }}>
                    Deactivating this location will affect other dependent records. Please review
                    the impact below.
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
                        if (lowerKey.includes("count") || lowerKey.includes("pricing")) return null;

                        let hasContent = false;
                        if (Array.isArray(val)) {
                          hasContent = val.length > 0;
                        } else if (typeof val === "object" && val !== null) {
                          const objEntries = Object.entries(val).filter(([subKey]) => {
                            const lk = subKey.toLowerCase();
                            return !lk.includes("count") && !lk.includes("pricing");
                          });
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
                                        <li key={i} style={{ marginBottom: "4px" }}>
                                          {typeof item === "object"
                                            ? item.name || item.title || item.firstName || item._id
                                            : item}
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
                                    {Object.entries(val)
                                      .map(([subKey, subVal]) => {
                                        const lk = subKey.toLowerCase();
                                        if (lk.includes("count") || lk.includes("pricing"))
                                          return null;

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
                                                style={{ margin: "4px 0 0 16px", paddingLeft: "0" }}
                                              >
                                                {subVal.map((item, i) => (
                                                  <li key={i} style={{ marginBottom: "4px" }}>
                                                    {typeof item === "object"
                                                      ? item.name ||
                                                        item.title ||
                                                        item.firstName ||
                                                        item._id
                                                      : item}
                                                  </li>
                                                ))}
                                              </ul>
                                            </li>
                                          );
                                        } else {
                                          if (!subVal) return null;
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
                                              <span style={{ marginLeft: "8px" }}>
                                                {typeof subVal === "object"
                                                  ? subVal.name ||
                                                    subVal.title ||
                                                    subVal.firstName ||
                                                    subVal._id
                                                  : subVal}
                                              </span>
                                            </li>
                                          );
                                        }
                                      })
                                      .filter(Boolean)}
                                    {Object.keys(val).length === 0 && (
                                      <li
                                        style={{
                                          color: "#94a3b8",
                                          fontStyle: "italic",
                                          listStyle: "none",
                                        }}
                                      >
                                        None
                                      </li>
                                    )}
                                  </ul>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    {Object.keys(diagnosisData).filter(
                      (k) => k !== "success" && k !== "message" && k !== "status",
                    ).length === 0 && (
                      <div style={{ textAlign: "center", padding: "20px", color: "#64748b" }}>
                        <CheckCircle size={32} color="#10b981" style={{ marginBottom: "8px" }} />
                        <p style={{ margin: 0 }}>No dependencies found. Safe to deactivate.</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ textAlign: "center", padding: "20px", color: "#64748b" }}>
                    <Loader2
                      className={usersStyles.spin}
                      size={24}
                      style={{ margin: "0 auto 10px", color: "#1089CB" }}
                    />
                    <p>Loading impact data...</p>
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  paddingTop: "16px",
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <button
                  className={usersStyles.secondaryBtn}
                  onClick={() => setDiagnosisModalOpen(false)}
                  style={{ padding: "8px 24px" }}
                >
                  Cancel
                </button>
                <button
                  className={usersStyles.addNewBtn}
                  style={{
                    background: "#dc2626",
                    color: "white",
                    padding: "8px 24px",
                    borderRadius: "6px",
                    fontWeight: "500",
                    transition: "background 0.2s",
                    border: "none",
                    outline: "none",
                  }}
                  onMouseOver={(e) => (e.target.style.background = "#b91c1c")}
                  onMouseOut={(e) => (e.target.style.background = "#dc2626")}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const rawId = locationToDeactivate?.id || locationToDeactivate?._id;
                    const finalId =
                      typeof rawId === "object" ? rawId.$oid || rawId.toString() : rawId;
                    statusMutation.mutate({
                      id: finalId,
                      payload: { status: false, isActive: false, confirmed: true },
                    });
                  }}
                  disabled={statusMutation.isPending}
                >
                  {statusMutation.isPending ? (
                    <Loader2 size={16} className={usersStyles.spin} />
                  ) : (
                    "Deactivate"
                  )}
                </button>
              </div>
            </div>
          </Modal>
        </PermissionGuard>
      )}

      {/* Add Location Modal */}
      {isModalOpen && (
        <PermissionGuard capability="location.create">
          <Modal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            title="Add New Location"
            compact
          >
            <AddLocation
              onClose={() => {
                setIsModalOpen(false);
                refetch();
              }}
              isPopup={true}
            />
          </Modal>
        </PermissionGuard>
      )}
    </div>
  );
};

export default LocationList;

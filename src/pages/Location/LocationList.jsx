import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchLocations,
  removeLocation,
  toggleLocationStatus,
} from "../../services/locationServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import { useNavigate, Link } from "react-router-dom";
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
} from "lucide-react";
import { toast } from "react-hot-toast";
import Table from "../../components/UI/Table/Table";
import Loader from "../../components/UI/Loader/Loader";
import AddLocation from "./Location";
import styles from "./locationList.module.css";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Name", key: "name", sortable: true, width: "200px", minWidth: "150px" },
  _id: { header: "ID", key: "_id", width: "100px" },
  fullAddress: { header: "Address", key: "fullAddress", width: "300px", minWidth: "200px" },
  pincode: { header: "Pincode", key: "pincode", width: "100px" },
  city: { header: "City", key: "city", width: "150px" },
  state: { header: "State", key: "state", width: "150px" },
  status: { header: "Status", key: "status", width: "120px" },
  createdAt: { header: "Date", key: "createdAt", width: "120px" },
};

const LocationList = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeStatus, setActiveStatus] = useState("All");

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "fullAddress",
    "pincode",
    "city",
    "state",
    "status",
    "createdAt",
  ]);
  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // API Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    cityFilter: "",
    pincodeFilter: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    cityFilter: "",
    pincodeFilter: "",
  });

  // --- Step 2: useQuery Update Karein ---
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["locations", appliedFilters, sortConfig, currentPage, activeStatus],
    queryFn: () =>
      fetchLocations({
        searchTerm: appliedFilters.searchTerm || undefined,
        city: appliedFilters.cityFilter || undefined,
        pincode: appliedFilters.pincodeFilter || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        page: currentPage,
        limit: 10,
        status:
          activeStatus === "Active"
            ? true
            : activeStatus === "Inactive"
              ? false
              : undefined,
      }),
    keepPreviousData: true,
  });

  const totalPages = data?.totalPages || 1; // API se total pages nikaalein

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

  const deleteMutation = useMutation({
    mutationFn: (id) => removeLocation(id),
    onSuccess: () => queryClient.invalidateQueries(["locations"]),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleLocationStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["locations"]);
    },
  });

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setAppliedFilters((prev) => {
        if (prev.searchTerm === quickSearch) return prev;
        return { ...prev, searchTerm: quickSearch };
      });
      setCurrentPage(1);
    }, 800);
    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);

  const handleApplyFilters = () => {
    setAppliedFilters((prev) => ({
      ...prev,
      cityFilter: tempFilters.cityFilter,
      pincodeFilter: tempFilters.pincodeFilter,
    }));
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    setTempFilters({ cityFilter: "", pincodeFilter: "" });
    setAppliedFilters((prev) => ({
      ...prev,
      cityFilter: "",
      pincodeFilter: "",
    }));
    setQuickSearch("");
    setCurrentPage(1);
    setShowFilters(false);
  };

  // Handlers
  const updateSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const handleExport = () => {
    // Agar locations API response hai, toh data extract karein (e.g., locations.data)
    const dataToExport = locations?.data || locations;

    // visibleKeys wahi array hai jo aapne Settings ya Table ke liye rakha hai
    exportToCSV(dataToExport, "Locations_Report", visibleKeys);
  };

  // Memoized Dynamic Columns
  const dynamicColumns = useMemo(() => {
    // 1. Pehle Select Checkbox column (Hamesha rahega)
    const cols = [
      {
        render: () => <input type="checkbox" className={styles.tableCheck} />,
        width: "40px",
      },
    ];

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
                const finalId = typeof rawId === 'object' ? (rawId.$oid || rawId.toString()) : rawId;
                
                if (finalId && finalId !== "[object Object]") {
                  window.location.href = `/location/${finalId}`;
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
          <span className={styles.idText}>
            {(row.id || row._id?.$oid || row._id || "").toString().slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => (
          <span>
            {row.createdAt
              ? new Date(row.createdAt).toLocaleDateString("en-GB")
              : "N/A"}
          </span>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const isRowActive = row.status !== false && row.isActive !== false;
          return (
            <span
              className={
                isRowActive
                  ? usersStyles.statusActive
                  : usersStyles.statusInactive
              }
            >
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
        <div className={usersStyles.actionGroup} style={{ gap: "5px" }}>
          <button
            className={styles.deleteActionBtn}
            title={row.status !== false ? "Deactivate" : "Activate"}
            onClick={() => {
              const locId = row._id?.$oid || row._id;
              const isRowActive = row.status !== false && row.isActive !== false;
              if (
                window.confirm(
                  `Are you sure you want to ${isRowActive ? "deactivate" : "activate"} this location?`,
                )
              ) {
                statusMutation.mutate({
                  id: locId,
                  currentStatus: isRowActive,
                });
              }
            }}
          >
            {row.status !== false && row.isActive !== false ? (
              <Trash2 size={18} color="#ee5d50" />
            ) : (
              <UserCheck size={18} color="#1089CB" />
            )}
          </button>
        </div>
      ),
    });

    return cols;
  }, [visibleKeys, navigate, deleteMutation, statusMutation]); // 👈 visibleKeys yahan hona MUST hai

  return (
    <div className={styles.container}>
      {isLoading && <Loader fullPage={true} text="Loading Users..." />}

      <div className={styles.tableCard}>
        <div className={styles.tableHeaderSection}>
          <h2 className={styles.tableTitle}>Location</h2>

          <div className={styles.rightActions}>
            {/* Search Bar grouped with buttons */}
            <div className={styles.searchContainer}>
              {/* <Search size={18} color="#707eae" /> */}
              <input
                type="text"
                placeholder="Quick Search..."
                className={styles.searchInput}
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setAppliedFilters((prev) => ({ ...prev, searchTerm: quickSearch }));
                    setCurrentPage(1);
                  }
                }}
              />
            </div>

            {/* 2. Filter Section with Outside Click */}
            <div className={styles.relative}>
              <button
                className={styles.ghostBtn}
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter size={16} /> Filter
                {(appliedFilters.cityFilter ||
                  appliedFilters.pincodeFilter ||
                  appliedFilters.searchTerm) && (
                    <span className={styles.activeFilterDot}></span>
                  )}
              </button>

              {showFilters && (
                <>
                  {/* Invisible Overlay for Outside Click */}
                  <div
                    className={styles.invisibleOverlay}
                    onClick={() => setShowFilters(false)}
                  />
                  <div className={styles.filterPopup}>
                    <div className={styles.popupHeader}>
                      <span>Advanced Filters</span>
                      <X
                        size={14}
                        onClick={() => setShowFilters(false)}
                        className={styles.cursorPointer}
                      />
                    </div>
                    <div className={styles.popupBody}>
                      <div className={styles.inputBox}>
                        <label>City</label>
                        <input
                          placeholder="Filter by city"
                          value={tempFilters.cityFilter}
                          onChange={(e) =>
                            setTempFilters({
                              ...tempFilters,
                              cityFilter: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className={styles.inputBox}>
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
                    <div className={styles.popupFooter}>
                      <button
                        className={styles.resetBtn}
                        onClick={handleResetFilters}
                      >
                        Reset
                      </button>
                      <button
                        className={styles.applyBtn}
                        onClick={handleApplyFilters}
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 3. Export Button */}
            <button className={styles.ghostBtn} onClick={handleExport}>
              <Download size={12} /> Export
            </button>

            {/* 4. Column Manager with Outside Click */}
            <div className={styles.columnManagerWrapper}>
              <button
                className={styles.ghostBtn}
                onClick={() => setShowColManager(!showColManager)}
              >
                <Settings2 size={12} /> Settings
              </button>

              {showColManager && (
                <>
                  {/* Invisible Overlay for Outside Click */}
                  <div
                    className={styles.invisibleOverlay}
                    onClick={() => setShowColManager(false)}
                  />
                  <div className={styles.colDropdown}>
                    <div className={styles.dropdownHeader}>
                      <span>Manage Columns</span>
                      <X
                        size={12}
                        className={styles.closeIcon}
                        onClick={() => setShowColManager(false)}
                      />
                    </div>
                    <div className={styles.optionsList}>
                      {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                        <label key={key} className={styles.colOption}>
                          <input
                            type="checkbox"
                            checked={visibleKeys.includes(key)}
                            onChange={() =>
                              setVisibleKeys((prev) =>
                                prev.includes(key)
                                  ? prev.filter((k) => k !== key)
                                  : [...prev, key],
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
            <button
              className={styles.primaryBtn}
              onClick={() => setIsModalOpen(true)}
            >
              <Plus size={12} /> Add Location
            </button>
          </div>
        </div>

        <div className={usersStyles.tabs}>
          {["All", "Active", "Inactive"].map((s) => (
            <button
              key={s}
              className={activeStatus === s ? usersStyles.tabActive : usersStyles.tab}
              onClick={() => {
                setActiveStatus(s);
                setCurrentPage(1);
              }}
            >
              {s}
            </button>
          ))}
        </div>

        <div className={styles.globalTableContainer}>
          <Table
            columns={dynamicColumns}
            data={locations}
            sortConfig={sortConfig}
            onSort={updateSort}
          />
        </div>
      </div>
      {/* --- Step 3: Pagination UI Add Karein --- */}
      {/* 👇 Condition: Jab locations 10 se zyada honge tabhi ye bar dikhegi */}
      {totalPages > 1 && (
        <div className={styles.paginationStickyBar}>
          <div className={styles.paginationInfo}>
            Showing <b>{locations.length}</b> locations
          </div>

          <div className={styles.paginationControls}>
            {/* PREVIOUS BUTTON */}
            <button
              className={styles.pageBtn}
              onClick={() => {
                setCurrentPage((prev) => Math.max(prev - 1, 1));
                window.scrollTo(0, 0);
              }}
              disabled={currentPage === 1}
              title="Previous Page"
            >
              <ChevronLeft size={18} />
            </button>

            <span className={styles.pageNumber}>
              Page <b>{currentPage}</b> of <b>{totalPages}</b>
            </span>

            {/* NEXT BUTTON */}
            <button
              className={styles.pageBtn}
              onClick={() => {
                setCurrentPage((prev) => Math.min(prev + 1, totalPages));
                window.scrollTo(0, 0);
              }}
              disabled={currentPage === totalPages}
              title="Next Page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
      {/* Add Location Modal */}
      {isModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3>Add New Location</h3>
              <button
                className={styles.closeBtn}
                onClick={() => setIsModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <AddLocation
                onClose={() => {
                  setIsModalOpen(false);
                  refetch();
                }}
                isPopup={true}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LocationList;

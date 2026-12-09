import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Filter,
  Download,
  Settings2,
  UserCheck,
  X
} from "lucide-react";
import { fetchPackages as fetchPkgs, createPackage as createPkg, updatePackage as updatePkg, updatePackageStatus } from "../../services/packageServices";
import { fetchCategories } from "../../services/categoryServices";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import { exportDataAPI, extractExportId } from "../../utils/exportUtils";
import { toast } from "react-hot-toast";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./packageList.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import usersStyles from "../Users/users.module.css";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "PACKAGE NAME", key: "name", sortable: true, width: "160px" },
  category: { header: "CATEGORY", key: "category", sortable: true },
  locations: { header: "LOCATIONS", key: "locations" },
  tiers: { header: "TIERS", key: "tiers", minWidth: "200px" },
  isActive: { header: "STATUS", key: "isActive" },
};

const ManagePackage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // UI States
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState(""); // "", "true", "false"
  const [visibleKeys, setVisibleKeys] = useState(["name", "category", "locations", "tiers", "isActive"]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // --- Debounce Search ---
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 800);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const { data: packagesRes, isLoading } = useQuery({
    queryKey: ["packages", debouncedSearch, activeFilter],
    queryFn: () => fetchPkgs({
      search: debouncedSearch,
      isActive: activeFilter === "" ? undefined : activeFilter
    })
  });

  const packages = useMemo(() => {
    const list = Array.isArray(packagesRes?.data) ? packagesRes.data : (Array.isArray(packagesRes) ? packagesRes : []);
    
    // Local Filter Fallback
    if (activeFilter === "true") {
      return list.filter(p => p.isActive !== false);
    }
    if (activeFilter === "false") {
      return list.filter(p => p.isActive === false);
    }
    return list;
  }, [packagesRes, activeFilter]);

  const { data: categoriesRes } = useQuery({
    queryKey: ["categories"],
    queryFn: () => fetchCategories(),
  });
  const categoriesList = useMemo(() => {
    if (!categoriesRes) return [];
    
    // Check all possible response structures
    const raw = categoriesRes.categories || categoriesRes.data || categoriesRes;
    let list = [];
    
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw?.data && Array.isArray(raw.data)) {
      list = raw.data;
    } else if (typeof raw === 'object' && raw !== null) {
      const possibleKeys = Object.keys(raw).filter(k => Array.isArray(raw[k]));
      if (possibleKeys.length > 0) list = raw[possibleKeys[0]];
    }
    
    return list;
  }, [categoriesRes]);

  // --- Mutations ---

  const createMutation = useMutation({
    mutationFn: (data) => createPkg(data),
    onSuccess: () => {
      queryClient.invalidateQueries(["packages"]);
    }
  });

  const updateMutation = useMutation({
    mutationFn: (data) => updatePkg(selectedPkg?._id || selectedPkg?.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(["packages"]);
      setSelectedPkg(null);
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }) => updatePackageStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries(["packages"]);
    }
  });

  const handleDelete = (pkg) => {
    if (window.confirm(`Are you sure you want to delete ${pkg.name}?`)) {
      deleteMutation.mutate(pkg._id || pkg.id);
    }
  };

  const handleExport = () => {
    exportDataAPI("/package/export", { packageIds: packages.map(extractExportId).filter(Boolean) }, "Packages_Report");
  };

  // Dynamic Columns Configuration
  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS).forEach((key) => {
      if (!visibleKeys.includes(key)) return;

      const config = { ...MASTER_COLUMN_CONFIGS[key] };

      if (key === "pricing") {
        config.render = (row) => <span>{row.pricing?.type || "N/A"}</span>;
      } else if (key === "isActive") {
        config.render = (row) => (
          <span className={row.isActive ? styles.statusActive : styles.statusInactive}>
            {row.isActive ? "Active" : "Inactive"}
          </span>
        );
      } else if (key === "name") {
        config.render = (row) => (
          <div
            className={styles.clickableName}
            onClick={() => navigate(`/packages/${row._id || row.id}`)}
            style={{
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              maxWidth: "160px",
              display: "inline-block"
            }}
            title={row.name}
          >
            {row.name}
          </div>
        );
      } else if (key === "locations") {
        config.render = (row) => {
          const locationNames = Array.isArray(row.locations)
            ? row.locations.map(loc => typeof loc === 'string' ? loc : (loc.name || loc.cityName || "Unknown"))
            : [];
          return (
            <span style={{ fontSize: "14px", color: "#1B2559" }}>
              {locationNames.join(", ") || "No locations"}
            </span>
          );
        };
      } else if (key === "tiers") {
        config.render = (row) => {
          const tierNames = Array.isArray(row.tiers)
            ? row.tiers.map(t => typeof t === 'string' ? t : (t.name || t.tierName || "Tier"))
            : [];
          return (
            <span style={{ fontSize: "13px", color: "#1B2559" }}>
              {tierNames.length > 0
                ? tierNames.map((tName, i) => (
                    <span
                      key={i}
                      style={{
                        display: "inline-block",
                        background: "#f0f4ff",
                        color: "#1089cb",
                        borderRadius: "12px",
                        padding: "2px 10px",
                        fontSize: "12px",
                        fontWeight: 500,
                        marginRight: "4px",
                        marginBottom: "2px",
                      }}
                    >
                      {tName}
                    </span>
                  ))
                : <span style={{ color: "#a3aed0" }}>No tiers</span>
              }
            </span>
          );
        };
      } else if (key === "category") {
         config.render = (row) => {
            const cat = row.category || row.categoryId;
            const catId = typeof cat === 'object' ? cat?._id || cat?.id : cat;
            const catObj = categoriesList.find(c => (c._id || c.id) === catId);
            const catName = typeof cat === 'object' && cat?.name ? cat.name : (catObj?.name || catObj?.label || catObj?.value || "—");
            return <span style={{ fontSize: "14px", color: "#1B2559" }}>{catName}</span>;
         };
      }
      cols.push(config);
    });

    // Actions Column
    cols.push({
      header: "ACTIONS",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button
            className={commonStyles.editBtn}
            onClick={() => navigate(`/packages/${row._id || row.id}`)}
            title="Edit Details"
          >
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            onClick={() => {
              if (window.confirm(`Are you sure you want to ${row.isActive ? 'deactivate' : 'activate'} this package?`)) {
                statusMutation.mutate({ id: row._id || row.id, isActive: !row.isActive });
              }
            }}
            title={row.isActive ? "Deactivate" : "Activate"}
          >
            {row.isActive ? (
              <Trash2 size={16} />
            ) : (
              <UserCheck size={16} color="#1089CB" />
            )}
          </button>
        </div>
      )
    });

    return cols;
  }, [visibleKeys, navigate, statusMutation]);

  const filteredData = packages; // Search handled by API query
  
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredData, currentPage]);

  return (
    <div className={commonStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading Packages..." />}

      <div className={commonStyles.header}>
        <h2 className={commonStyles.title}>Package Listings</h2>

        <div className={commonStyles.actions}>
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Search packages..."
              className={commonStyles.searchInput}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Filter */}
          <div className={commonStyles.relative}>
            <button className={commonStyles.secondaryBtn} onClick={() => setShowFilters(!showFilters)}>
              <Filter size={14} /> Filter
              {searchTerm && <span className={styles.activeFilterDot}></span>}
            </button>
              {showFilters && (
                <>
                  <div className={commonStyles.invisibleOverlay} onClick={() => setShowFilters(false)} />
                  <div className={commonStyles.filterPopup}>
                    <div className={commonStyles.popupHeader}>
                      <span>Filter Options</span>
                      <X size={14} className={commonStyles.cursorPointer} onClick={() => setShowFilters(false)} />
                    </div>
                    <div className={commonStyles.popupBody}>
                      <div className={commonStyles.inputBox}>
                        <label>Status</label>
                        <select
                          className={styles.filterSelect}
                          value={activeFilter}
                          onChange={(e) => setActiveFilter(e.target.value)}
                        >
                          <option value="">All Packages</option>
                          <option value="true">Active Only</option>
                          <option value="false">Inactive Only</option>
                        </select>
                      </div>
                    </div>
                    <div className={commonStyles.popupFooter}>
                      <button
                        className={commonStyles.resetBtn}
                        onClick={() => {
                          setActiveFilter("");
                          setSearchTerm("");
                        }}
                      >
                        Reset All
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Export */}
            <button className={commonStyles.secondaryBtn} onClick={handleExport}>
              <Download size={14} /> Export
            </button>

            {/* Settings / Column Manager */}
            <div className={commonStyles.relative}>
              <button className={commonStyles.secondaryBtn} onClick={() => setShowColManager(!showColManager)}>
                <Settings2 size={14} /> Settings
              </button>
              {showColManager && (
                <>
                  <div className={commonStyles.invisibleOverlay} onClick={() => setShowColManager(false)} />
                  <div className={commonStyles.colDropdown}>
                    <div className={commonStyles.popupHeader}>
                      <span>Manage Columns</span>
                      <X size={14} className={commonStyles.cursorPointer} onClick={() => setShowColManager(false)} />
                    </div>
                    <div className={commonStyles.optionsList}>
                      {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                        <label key={key} className={commonStyles.colOption}>
                          <input
                            type="checkbox"
                            checked={visibleKeys.includes(key)}
                            onChange={() =>
                              setVisibleKeys((prev) =>
                                prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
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

            {/* Add New Button */}
            <button className={commonStyles.primaryBtn} onClick={() => navigate("/packages/add")}>
              + Add Package
            </button>
          </div>
        </div>

        <div className={commonStyles.tabs}>
          {[
            { label: "All", value: "" },
            { label: "Active", value: "true" },
            { label: "Inactive", value: "false" }
          ].map((tab) => (
            <button
              key={tab.label}
              className={activeFilter === tab.value ? commonStyles.tabActive : commonStyles.tab}
              onClick={() => {
                setActiveFilter(tab.value);
                // page state nahi hai ManagePackage mein currently but existing logic debounce use karta hai
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className={commonStyles.card}>
          <div className={commonStyles.responsiveTable}>
            <Table
              columns={dynamicColumns}
              data={paginatedData}
            />
          </div>
          {totalPages >= 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredData.length}
              onPageChange={setCurrentPage}
              itemName="packages"
            />
          )}
        </div>
    </div>
  );
};

export default ManagePackage;

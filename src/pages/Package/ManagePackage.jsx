import PermissionGuard from "../../components/RBAC/PermissionGuard";
import React, { useState, useMemo } from "react";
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
  X,
} from "lucide-react";
import { fetchPackages as fetchPkgs, updatePackageStatus } from "../../services/packageServices";
import { fetchCategories } from "../../services/categoryServices";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./packageList.module.css";
import listing from "../../styles/listing.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import usersStyles from "../Users/users.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "PACKAGE NAME", key: "name", sortable: false, width: "160px" },
  category: { header: "CATEGORY", key: "category", sortable: false },
  locations: { header: "LOCATIONS", key: "locations" },
  tiers: { header: "TIERS", key: "tiers", minWidth: "200px" },
  isActive: { header: "STATUS", key: "isActive" },
};

const ManagePackage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // UI States
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const {
    search: searchTerm,
    debouncedSearch: appliedSearch,
    setSearch: setSearchTerm,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: () => {
      setCurrentPage(1);
    },
  });
  const [activeFilter, setActiveFilter] = useState("");
  const [tempFilter, setTempFilter] = useState(""); // "", "true", "false"
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "category",
    "locations",
    "tiers",
    "isActive",
  ]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 17;

  const {
    data: packagesRes,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["packages", appliedSearch, activeFilter, currentPage],
    queryFn: async () => {
      const fetchPage = (page) =>
        fetchPkgs({
          searchTerm: appliedSearch,
          page,
          limit: itemsPerPage,
          isActive: activeFilter === "" ? undefined : activeFilter,
        });
      const response = await fetchPage(currentPage);
      const pageCount = Math.max(1, response?.totalPages ?? 1);
      return currentPage > pageCount ? fetchPage(pageCount) : response;
    },
  });

  const packages = useMemo(() => {
    const list = Array.isArray(packagesRes?.data)
      ? packagesRes.data
      : Array.isArray(packagesRes)
        ? packagesRes
        : [];

    return list;
  }, [packagesRes]);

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
    } else if (typeof raw === "object" && raw !== null) {
      const possibleKeys = Object.keys(raw).filter((k) => Array.isArray(raw[k]));
      if (possibleKeys.length > 0) list = raw[possibleKeys[0]];
    }

    return list;
  }, [categoriesRes]);

  // --- Mutations ---

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }) => updatePackageStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packages"] });
    },
  });

  const selection = useListingSelection(
    packages,
    JSON.stringify([currentPage, appliedSearch, activeFilter]),
    isFetching || isError || statusMutation.isPending,
  );
  const handleExport = () =>
    selection.runExport("/package/export", "packageIds", "Packages_Report");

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
          <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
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
              maxWidth: "360px",
              display: "inline-block",
            }}
            title={row.name}
          >
            {row.name}
          </div>
        );
      } else if (key === "locations") {
        config.render = (row) => {
          const locationNames = Array.isArray(row.locations)
            ? row.locations.map((loc) =>
                typeof loc === "string" ? loc : loc.name || loc.cityName || "Unknown",
              )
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
            ? row.tiers.map((t) => (typeof t === "string" ? t : t.name || t.tierName || "Tier"))
            : [];
          return (
            <span style={{ fontSize: "13px", color: "#1B2559" }}>
              {tierNames.length > 0 ? (
                tierNames.map((tName, i) => (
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
              ) : (
                <span style={{ color: "#a3aed0" }}>No tiers</span>
              )}
            </span>
          );
        };
      } else if (key === "category") {
        config.render = (row) => {
          const cat = row.category || row.categoryId;
          const catId = typeof cat === "object" ? cat?._id || cat?.id : cat;
          const catObj = categoriesList.find((c) => (c._id || c.id) === catId);
          const catName =
            typeof cat === "object" && cat?.name
              ? cat.name
              : catObj?.name || catObj?.label || catObj?.value || "—";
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
          <PermissionGuard capability="package.status">
            <button
              className={commonStyles.deleteBtn}
              disabled={statusMutation.isPending}
              onClick={() => {
                if (
                  window.confirm(
                    `Are you sure you want to ${row.isActive ? "deactivate" : "activate"} this package?`,
                  )
                ) {
                  statusMutation.mutate({ id: row._id || row.id, isActive: !row.isActive });
                }
              }}
              title={row.isActive ? "Deactivate" : "Activate"}
            >
              {row.isActive ? <Trash2 size={16} /> : <UserCheck size={16} color="#1089CB" />}
            </button>
          </PermissionGuard>
        </div>
      ),
    });

    return cols;
  }, [visibleKeys, navigate, statusMutation, categoriesList]);

  const totalPages = Math.max(1, packagesRes?.totalPages ?? 1);
  const pageToShow = Math.min(currentPage, totalPages);
  const paginatedData = packages;

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Package Listings</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search services"
            className={listing.search}
          />

          {/* Filter */}
          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                setTempFilter(activeFilter);
                setShowFilters(!showFilters);
                setShowColManager(false);
              }}
            >
              <Filter size={14} /> Filter
              {(appliedSearch || activeFilter) && <span className={listing.activeFilterDot} />}
            </button>
            {showFilters && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowFilters(false)}
                />
                <div className={`${commonStyles.filterPopup} ${listing.filterPopup}`}>
                  <div className={commonStyles.popupHeader}>
                    <span>Filter Options</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Status</label>
                      <select value={tempFilter} onChange={(e) => setTempFilter(e.target.value)}>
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
                        setTempFilter("");
                        setActiveFilter("");
                        clearSearch();
                        setCurrentPage(1);
                        setShowFilters(false);
                      }}
                    >
                      Reset
                    </button>
                    <button
                      className={commonStyles.applyBtn}
                      onClick={() => {
                        setActiveFilter(tempFilter);
                        submitSearch(searchTerm);
                        setCurrentPage(1);
                        setShowFilters(false);
                      }}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Export */}
          <PermissionGuard capabilities={["package.read", "package.export"]} match="ALL">
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              disabled={selection.disabled}
              title={selection.title}
              onClick={handleExport}
            >
              <Download size={14} /> {selection.label}
            </button>
          </PermissionGuard>

          {/* Settings / Column Manager */}
          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                setShowColManager(!showColManager);
                setShowFilters(false);
              }}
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

          {/* Add New Button */}
          <PermissionGuard capability="package.create">
            <button className={commonStyles.primaryBtn} onClick={() => navigate("/packages/add")}>
              <Plus size={16} /> Add Package
            </button>
          </PermissionGuard>
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {[
          { label: "All", value: "" },
          { label: "Active", value: "true" },
          { label: "Inactive", value: "false" },
        ].map((tab) => (
          <button
            key={tab.label}
            className={activeFilter === tab.value ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveFilter(tab.value);
              setCurrentPage(1);
            }}
          >
            {tab.label}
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
        <div className={listing.tableScroll}>
          <Table
            columns={[selection.column, ...dynamicColumns]}
            loading={isLoading}
            data={paginatedData}
          />
        </div>
        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={packagesRes?.total ?? 0}
              onPageChange={setCurrentPage}
              itemName="packages"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default ManagePackage;

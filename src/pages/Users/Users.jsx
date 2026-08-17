import React, { useState, useMemo, useCallback } from "react";
import {
  Trash2,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Filter,
  Download,
  Settings2,
  X,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchUsers, deactivateUser } from "../../services/userServices";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Loader from "../../components/UI/Loader/Loader";
import styles from "./users.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import { useEffect } from "react";

const MASTER_USER_COLUMNS = {
  fullName: {
    header: "User Name",
    key: "fullName",
    sortable: true,
    width: "180px",
  },
  email: {
    header: "Email",
    key: "email",
    sortable: true,
    width: "220px",
  },
  phoneNumber: {
    header: "Phone",
    key: "phoneNumber",
    width: "140px",
  },
  createdAt: {
    header: "Created On",
    key: "createdAt",
    sortable: true,
    width: "140px",
  },
  role: {
    header: "Role",
    key: "role",
    width: "110px",
  },
};

const Users = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeStatus, setActiveStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [visibleKeys, setVisibleKeys] = useState([
    "fullName",
    "email",
    "phoneNumber",
    "createdAt",
  ]);
  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // Quick Search state
  const [quickSearch, setQuickSearch] = useState("");

  // tempFilters sirf filter popup ke liye hai
  const [tempFilters, setTempFilters] = useState({
    search: "",
    phoneNumber: "",
  });

  // appliedFilters wo hai jo API mein jayega
  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    phoneNumber: "",
  });

  // --- API Fetch ---
  const { data: apiResponse, isLoading } = useQuery({
    queryKey: ["users", page, activeStatus, appliedFilters, sortConfig],
    queryFn: () =>
      fetchUsers({
        page,
        limit: 10,
        role: "USER",
        isComplete: true,
        search: appliedFilters.search || undefined, // Sirf applied val jayegi
        phoneNumber: appliedFilters.phoneNumber || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        isActive:
          activeStatus === "Active"
            ? true
            : activeStatus === "Inactive"
              ? false
              : undefined,
      }),
    keepPreviousData: true,
  });

  const mutation = useMutation({
    mutationFn: ({ id, currentStatus }) => deactivateUser(id, currentStatus),
    onSuccess: () => queryClient.invalidateQueries(["users"]),
  });

  // --- Optimized Helpers ---
  const formatDate = useCallback((dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr?.$date || dateStr);
    return isNaN(d)
      ? "—"
      : d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
  }, []);

  const handleUserClick = useCallback(
    (id) => {
      navigate(`/users/${id}`);
    },
    [navigate],
  );

  const handleApplyFilters = () => {
    setAppliedFilters(tempFilters);
    if (quickSearch !== tempFilters.search) {
      setQuickSearch(tempFilters.search);
    }
    setPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    const reset = { search: "", phoneNumber: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setQuickSearch("");
    setPage(1);
    setShowFilters(false);
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setAppliedFilters((prev) => {
        if (prev.search === quickSearch) return prev;
        return { ...prev, search: quickSearch };
      });
      setTempFilters((prev) => {
        if (prev.search === quickSearch) return prev;
        return { ...prev, search: quickSearch };
      });
      setPage(1); // Search badalne par page 1 par reset karein
    }, 800); // 800ms wait after typing stops

    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);
  const columns = useMemo(() => {
    const cols = [
      {
        // header: "Select",
        render: () => <input type="checkbox" className={styles.tableCheck} />,
        width: "40px",
      },
    ];

    Object.keys(MASTER_USER_COLUMNS).forEach((key) => {
      if (!visibleKeys.includes(key)) return; // Skip if not visible

      const config = { ...MASTER_USER_COLUMNS[key] };
      if (key === "fullName") {
        config.render = (row) => (
          <span
            className={styles.clickableName}
            onClick={() => handleUserClick(row._id?.$oid || row._id)}
          >
            {row.fullName || "Guest User"}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => formatDate(row.createdAt);
      }
      cols.push(config);
    });

    cols.push(
      {
        header: "Status",
        render: (row) => (
          <span
            className={
              row.isActive ? styles.statusActive : styles.statusInactive
            }
          >
            {row.isActive ? "Active" : "Inactive"}
          </span>
        ),
      },
      {
        header: "Actions",
        render: (row) => (
          <div className={commonStyles.actionBtns}>
            <button
              className={commonStyles.deleteBtn}
              onClick={() =>
                mutation.mutate({
                  id: row._id?.$oid || row._id,
                  currentStatus: row.isActive,
                })
              }
            >
              {row.isActive ? (
                <Trash2 size={16} />
              ) : (
                <UserCheck size={16} color="#015F9D" />
              )}
            </button>
          </div>
        ),
      },
    );
    return cols;
  }, [visibleKeys, mutation, handleUserClick, formatDate]);

  const rawData = apiResponse?.data || [];

  return (
    <div className={commonStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading Users..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Users</h1>

        <div className={commonStyles.actions}>
          {/* QUICK SEARCH */}
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={commonStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedFilters((prev) => ({ ...prev, search: quickSearch }));
                  setTempFilters((prev) => ({ ...prev, search: quickSearch }));
                  setPage(1);
                }
              }}
            />
          </div>

          {/* FILTER BUTTON */}
          <div className={commonStyles.relative}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={12} /> Filter
              {(appliedFilters.search || appliedFilters.phoneNumber) && (
                <span className={styles.activeFilterDot}></span>
              )}
            </button>

            {showFilters && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowFilters(false)}
                />
                <div className={commonStyles.filterPopup}>
                  <div className={commonStyles.popupHeader}>
                    <span>Filter Users</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Search Name or Email</label>
                      <input
                        placeholder="e.g. Abhay"
                        value={tempFilters.search}
                        onChange={(e) =>
                          setTempFilters({
                            ...tempFilters,
                            search: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className={commonStyles.inputBox}>
                      <label>Phone Number</label>
                      <input
                        placeholder="e.g. 9595xxxxxx"
                        value={tempFilters.phoneNumber}
                        onChange={(e) =>
                          setTempFilters({
                            ...tempFilters,
                            phoneNumber: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className={commonStyles.popupFooter}>
                    <button
                      onClick={handleResetFilters}
                      className={commonStyles.resetBtn}
                    >
                      Reset
                    </button>
                    <button
                      onClick={handleApplyFilters}
                      className={commonStyles.applyBtn}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            className={commonStyles.secondaryBtn}
            onClick={() => exportToCSV(rawData, "Users_Export", visibleKeys)}
          >
            <Download size={14} /> Export
          </button>

          <div className={styles.columnManagerContainer}>
            <button
              className={styles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={12} /> Settings
            </button>

            {showColManager && (
              <>
                {/* Invisible Overlay for Outside Click */}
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
                    {Object.keys(MASTER_USER_COLUMNS).map((key) => (
                      <label key={key} className={commonStyles.colOption}>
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
                        {MASTER_USER_COLUMNS[key].header}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatus(s);
              setPage(1);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
          <Table
            columns={columns}
            data={rawData}
            sortConfig={sortConfig}
            onSort={(key) =>
              setSortConfig((p) => ({
                key,
                direction:
                  p.key === key && p.direction === "asc" ? "desc" : "asc",
              }))
            }
          />
        </div>
        {/* 👇 Sirf tabhi dikhega jab 10 se zyada users honge */}
        {(apiResponse?.pagination?.totalResults > 10) && (
          <div className={styles.footer}>
            <span className={styles.entryText}>
              Showing <b>{rawData.length}</b> users
            </span>
            <div className={styles.pagination}>
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft size={20} />
              </button>
              <span className={styles.pageInfo}>
                Page <b>{page}</b> of{" "}
                <b>{apiResponse?.pagination?.pages || 1}</b>
              </span>
              <button
                disabled={page >= (apiResponse?.pagination?.pages || 1)}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Users;

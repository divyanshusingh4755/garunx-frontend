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
import { useEffect } from "react";

const MASTER_AGENT_COLUMNS = {
  fullName: { header: "Agent Name", key: "fullName", sortable: true },
  email: { header: "Email", key: "email", sortable: true },
  phoneNumber: { header: "Phone", key: "phoneNumber" },
  kycStatus: { header: "KYC Status", key: "kycStatus" },
  createdAt: { header: "Joined On", key: "createdAt", sortable: true },
  role: { header: "Role", key: "role" },
};

const Agents = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // --- UI States ---
  const [page, setPage] = useState(1);
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");

  const [visibleKeys, setVisibleKeys] = useState([
    "fullName",
    "email",
    "phoneNumber",
    "kycStatus",
    "createdAt",
  ]);
  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    search: "",
    phoneNumber: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    phoneNumber: "",
  });

  // --- API Fetch ---
  const { data: apiResponse, isLoading } = useQuery({
    queryKey: ["agents", page, appliedFilters, sortConfig, activeStatus],
    queryFn: () =>
      fetchUsers({
        page,
        limit: 10,
        role: "COORDINATOR",
        isComplete: true,
        search: appliedFilters.search || undefined,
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
    onSuccess: () => queryClient.invalidateQueries(["agents"]),
  });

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
    (row) => {
      const id = row._id?.$oid || row._id;
      navigate(`/coordinators/${id}`);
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
    }, 800); // 800ms ka wait karega typing rukne ke baad

    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);
  const columns = useMemo(() => {
    const cols = [{ render: () => <input type="checkbox" />, width: "40px" }];

    Object.keys(MASTER_AGENT_COLUMNS).forEach((key) => {
      if (!visibleKeys.includes(key)) return; // Skip if not visible

      const config = { ...MASTER_AGENT_COLUMNS[key] };
      if (key === "fullName") {
        config.render = (row) => (
          <span
            className={styles.clickableName}
            onClick={() => handleUserClick(row)}
          >
            {row.fullName || "N/A"}
          </span>
        );
      } else if (key === "kycStatus") {
        config.render = (row) => (
          <span className={styles.statusBadge}>
            {row.documentVerification?.status || "PENDING"}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => formatDate(row.createdAt);
      }
      cols.push(config);
    });

    cols.push({
      header: "Status",
      render: (row) => (
        <span
          className={row.isActive ? styles.statusActive : styles.statusInactive}
        >
          {row.isActive ? "Active" : "Inactive"}
        </span>
      ),
    });

    cols.push({
      header: "Actions",
      render: (row) => (
        <div className={styles.actionGroup}>
          <button
            className={styles.deleteBtn}
            onClick={() =>
              mutation.mutate({
                id: row._id?.$oid || row._id,
                currentStatus: row.isActive,
              })
            }
          >
            {row.isActive ? (
              <Trash2 size={20} color="#ee5d50" />
            ) : (
              <UserCheck size={20} color="#015F9D" />
            )}
          </button>
        </div>
      ),
    });
    return cols;
  }, [visibleKeys, mutation, handleUserClick, formatDate]);

  const rawData = apiResponse?.data || [];

  return (
    <div className={styles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading Users..." />}

      <div className={styles.header}>
        <h1 className={styles.title}>Coordinators</h1>
        <div className={styles.actions}>
          <div className={styles.searchWrapper}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={styles.searchInput}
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
          {/* --- Filter Section with Outside Click --- */}
          <div className={styles.columnManagerContainer}>
            <button
              className={styles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={12} /> Filter
              {(appliedFilters.search || appliedFilters.phoneNumber) && (
                <div className={styles.activeFilterDot} />
              )}
            </button>

            {showFilters && (
              <>
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 9998,
                    background: "transparent",
                  }}
                  onClick={() => setShowFilters(false)}
                />
                <div className={styles.filterPopup}>
                  <div className={styles.popupHeader}>
                    <span>Filter Coordinators</span>
                    <X
                      size={14}
                      className={styles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={styles.popupBody}>
                    <div className={styles.inputBox}>
                      <label>Search (Name/Email)</label>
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
                    <div className={styles.inputBox}>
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
                  <div className={styles.popupFooter}>
                    <button
                      onClick={handleResetFilters}
                      className={styles.resetBtn}
                    >
                      Reset
                    </button>
                    <button
                      onClick={handleApplyFilters}
                      className={styles.applyBtn}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            className={styles.secondaryBtn}
            onClick={() => exportToCSV(rawData, "Coordinators", visibleKeys)}
          >
            <Download size={12} /> Export
          </button>

          {/* --- Settings Section with Outside Click --- */}
          <div className={styles.columnManagerContainer}>
            <button
              className={styles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={12} /> Settings
            </button>
            {showColManager && (
              <>
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 9998,
                    background: "transparent",
                  }}
                  onClick={() => setShowColManager(false)}
                />
                <div className={styles.colDropdown}>
                  <div className={styles.popupHeader}>
                    <span>Manage Columns</span>
                    <X
                      size={14}
                      className={styles.cursorPointer}
                      onClick={() => setShowColManager(false)}
                    />
                  </div>
                  <div className={styles.optionsList}>
                    {Object.keys(MASTER_AGENT_COLUMNS).map((key) => (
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
                        {MASTER_AGENT_COLUMNS[key].header}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.tabs}>
          {["All", "Active", "Inactive"].map((s) => (
            <button
              key={s}
              className={activeStatus === s ? styles.tabActive : styles.tab}
              onClick={() => {
                setActiveStatus(s);
                setPage(1);
              }}
            >
              {s}
            </button>
          ))}
        </div>

        <div className={styles.responsiveTable}>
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

        {/* 👇 Condition: Sirf 10 se zyada coordinators hone par hi pagination dikhega */}
        {rawData.length > 10 && (
          <div className={styles.footer}>
            <span className={styles.entryText}>
              Showing <b>{rawData.length}</b> coordinators
            </span>
            <div className={styles.pagination}>
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className={styles.deleteBtn}
              >
                <ChevronLeft size={24} />
              </button>
              <span className={styles.pageInfo}>
                Page {page} of {apiResponse?.pagination?.pages || 1}
              </span>
              <button
                disabled={page >= (apiResponse?.pagination?.pages || 1)}
                onClick={() => setPage((p) => p + 1)}
                className={styles.deleteBtn}
              >
                <ChevronRight size={24} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Agents;

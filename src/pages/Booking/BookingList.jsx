import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchBookings } from "../../services/bookingServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Download,
  Filter,
  X,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Upload,
} from "lucide-react";
import Table from "../../components/UI/Table/Table";
import Loader from "../../components/UI/Loader/Loader";
import styles from "../Location/locationList.module.css";

const MASTER_COLUMN_CONFIGS = {
  customerName: { header: "Customer Name", key: "customerName", width: "200px", minWidth: "180px" },
  createdAt: { header: "Booked On", key: "createdAt", width: "120px", minWidth: "120px" },
  status: { header: "Booking Status", key: "status", width: "150px", minWidth: "130px" },
  bookingReference: { header: "Booking ID", key: "bookingReference", width: "180px", minWidth: "150px" },
  bookedBy: { header: "Booking Made By", key: "bookedBy", width: "180px", minWidth: "150px" },
  role: { header: "Role", key: "role", width: "150px", minWidth: "130px" },
  scheduledAt: { header: "Scheduled For", key: "scheduledAt", width: "180px", minWidth: "160px" },
};

const BookingList = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // UI States
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeStatus, setActiveStatus] = useState("All");

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "customerName",
    "createdAt",
    "status",
    "bookingReference",
    "bookedBy",
    "role",
    "scheduledAt"
  ]);
  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // API Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    status: "",
    paymentStatus: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    status: "",
    paymentStatus: "",
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["bookings", appliedFilters, sortConfig, currentPage, activeStatus],
    queryFn: () =>
      fetchBookings({
        searchTerm: appliedFilters.searchTerm || undefined,
        status: appliedFilters.status || (activeStatus !== "All" ? activeStatus.toUpperCase() : undefined),
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        page: currentPage,
        limit: 10,
      }),
    keepPreviousData: true,
  });

  const totalPages = data?.totalPages || 1;

  const bookings = useMemo(() => {
    const list = data?.data || data || [];
    if (!Array.isArray(list)) return [];
    
    // Additional frontend filtering if API doesn't support all
    let filteredList = list;
    
    if (activeStatus !== "All") {
      filteredList = filteredList.filter(b => b.status === activeStatus.toUpperCase());
    }
    
    return filteredList.map(item => ({
      ...item,
      customerName: item.customerDetails?.name || "N/A",
      bookedBy: item.bookedBy || item.userId?.email || "N/A", // Default mapped values
      role: "Coordinator", // Hardcoded as placeholder based on mockup
    }));
  }, [data, activeStatus]);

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
      status: tempFilters.status,
      paymentStatus: tempFilters.paymentStatus,
    }));
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    setTempFilters({ status: "", paymentStatus: "" });
    setAppliedFilters((prev) => ({
      ...prev,
      status: "",
      paymentStatus: "",
    }));
    setQuickSearch("");
    setCurrentPage(1);
    setShowFilters(false);
  };

  const updateSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const handleExport = () => {
    exportToCSV(bookings, "Bookings_Report", visibleKeys);
  };

  const dynamicColumns = useMemo(() => {
    const cols = [
      {
        render: () => <input type="checkbox" className={styles.tableCheck} />,
        width: "40px",
      },
    ];

    Object.keys(MASTER_COLUMN_CONFIGS).forEach((key) => {
      if (!visibleKeys.includes(key)) return;

      const config = { ...MASTER_COLUMN_CONFIGS[key] };

      if (key === "customerName") {
        config.render = (row) => (
          <span
            className={styles.locationNameLink}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const locId = row._id?.$oid || row._id;
              navigate(`/booking/${locId}`);
            }}
          >
            {row.customerName || "N/A"}
          </span>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const val = row[key];
          const isSuccess = val === "PAID" || val === "CONFIRMED" || val === "COMPLETED";
          
          let className = isSuccess ? usersStyles.statusActive : usersStyles.statusInactive;
          
          return (
            <span className={className} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              {isSuccess && <span style={{ color: "green", fontWeight: "bold" }}>✓</span>} 
              {val}
            </span>
          );
        };
      } else if (key === "scheduledAt" || key === "createdAt") {
        config.render = (row) => (
          <span>
            {row[key]
              ? new Date(row[key]).toLocaleString("en-GB", {
                  month: 'short', day: 'numeric', year: 'numeric',
                  hour: '2-digit', minute: '2-digit', hour12: true
                })
              : "N/A"}
          </span>
        );
      }

      cols.push(config);
    });

    return cols;
  }, [visibleKeys, navigate]);

  return (
    <div className={styles.container}>
      {isLoading && <Loader fullPage={true} text="Loading Bookings..." />}

      <div className={styles.tableCard}>
        <div className={styles.tableHeaderSection}>
          <h2 className={styles.tableTitle}>Bookings</h2>

          <div className={styles.rightActions}>
            <div className={styles.searchContainer}>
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
            
            <button className={styles.primaryBtn} onClick={() => {}}>
              Instant Booking
            </button>

            <div className={styles.relative}>
              <button
                className={styles.ghostBtn}
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter size={16} /> Filter
                {(appliedFilters.status ||
                  appliedFilters.paymentStatus ||
                  appliedFilters.searchTerm) && (
                    <span className={styles.activeFilterDot}></span>
                  )}
              </button>

              {showFilters && (
                <>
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
                        <label>Status</label>
                        <input
                          placeholder="e.g. CONFIRMED, PENDING"
                          value={tempFilters.status}
                          onChange={(e) =>
                            setTempFilters({
                              ...tempFilters,
                              status: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className={styles.inputBox}>
                        <label>Payment Status</label>
                        <input
                          placeholder="e.g. PAID, FAILED"
                          value={tempFilters.paymentStatus}
                          onChange={(e) =>
                            setTempFilters({
                              ...tempFilters,
                              paymentStatus: e.target.value,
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

            <button className={styles.ghostBtn} onClick={handleExport}>
              <Download size={12} /> Export
            </button>
            <button className={styles.ghostBtn} onClick={() => {}}>
              <Upload size={12} /> Import
            </button>

            <div className={styles.columnManagerWrapper}>
              <button
                className={styles.ghostBtn}
                onClick={() => setShowColManager(!showColManager)}
              >
                <Settings2 size={12} /> Settings
              </button>

              {showColManager && (
                <>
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
          </div>
        </div>

        <div className={usersStyles.tabs}>
          {["All", "Confirmed", "Pending", "Completed", "Cancelled"].map((s) => (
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
            data={bookings}
            sortConfig={sortConfig}
            onSort={updateSort}
          />
        </div>
      </div>
      
      {totalPages > 1 && (
        <div className={styles.paginationStickyBar}>
          <div className={styles.paginationInfo}>
            Showing <b>{bookings.length}</b> bookings
          </div>

          <div className={styles.paginationControls}>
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
    </div>
  );
};

export default BookingList;

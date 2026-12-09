import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchBookings } from "../../services/bookingServices";
import usersStyles from "../Users/users.module.css";
import { exportDataAPI, extractExportId } from "../../utils/exportUtils";
import { useNavigate } from "react-router-dom";
import BOOKING_ENDPOINTS from "../../api/endpoints/booking";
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
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "../Location/locationList.module.css";
import commonStyles from "../../styles/manageLayout.module.css";

const MASTER_COLUMN_CONFIGS = {
  customerName: { header: "CUSTOMER NAME", key: "customerName", width: "200px", minWidth: "180px" },
  createdAt: { header: "BOOKED ON", key: "createdAt", width: "120px", minWidth: "120px" },
  status: { header: "BOOKING - STATUS", key: "status", width: "150px", minWidth: "130px" },
  bookingReference: { header: "BOOKING - ID", key: "bookingReference", width: "180px", minWidth: "150px" },
  bookedBy: { header: "BOOKING MADE BY", key: "bookedBy", width: "180px", minWidth: "150px" },
  role: { header: "ROLE", key: "role", width: "150px", minWidth: "130px" },
  scheduledAt: { header: "SCHEDULED FOR", key: "scheduledAt", width: "180px", minWidth: "160px" },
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

  const { data, isLoading, isFetching, refetch } = useQuery({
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
      customerName: item.customerDetails?.name || "Aman Sharma", // Changed default to mockup style
      bookedBy: item.bookedBy || item.userId?.email || "Allen John", // Hardcoded as placeholder based on mockup
      role: "Coordinator", // Hardcoded as placeholder based on mockup
    }));
  }, [data, activeStatus]);

  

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
    exportDataAPI(BOOKING_ENDPOINTS.EXPORT_BOOKINGS, { bookingIds: bookings.map(b => b.bookingId || b._id?.$oid || b._id).filter(Boolean) }, "Bookings_Report");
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
      } else if (key === "bookingReference") {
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
            {row.bookingReference || "N/A"}
          </span>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const val = row[key];
          const isSuccess = val === "Succeeded" || val === "PAID" || val === "CONFIRMED" || val === "COMPLETED";
          
          let className = isSuccess ? usersStyles.statusActive : usersStyles.statusInactive;
          
          // Let's normalize display value
          let displayVal = val;
          if (val === "PAID" || val === "CONFIRMED" || val === "COMPLETED") displayVal = "Succeeded";
          
          return (
            <span 
              className={className} 
              style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '4px',
                maxWidth: '120px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              title={val}
            >
              {isSuccess && <span style={{ color: "green", fontWeight: "bold", flexShrink: 0 }}>✓</span>} 
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayVal}</span>
            </span>
          );
        };
      } else if (key === "scheduledAt" || key === "createdAt") {
        config.render = (row) => (
          <span style={{ whiteSpace: "nowrap" }}>
            {row[key]
              ? new Date(row[key]).toLocaleDateString("en-US", {
                  month: 'short', day: '2-digit', year: '2-digit'
                }) + ', ' + new Date(row[key]).toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit' })
              : "N/A"}
          </span>
        );
      }
      cols.push(config);
    });
    return cols;
  }, [visibleKeys]);

  return (
    <div className={commonStyles.pageContainer}>
      {(isLoading || isFetching) && <Loader fullPage={true} text="Loading Bookings..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Bookings</h1>

        <div className={commonStyles.actions}>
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
                    <X size={14} className={commonStyles.cursorPointer} onClick={() => setShowFilters(false)} />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Status</label>
                      <select value={tempFilters.status} onChange={(e) => setTempFilters({ ...tempFilters, status: e.target.value })}>
                        <option value="">All Statuses</option>
                        <option value="Succeeded">Succeeded</option>
                        <option value="Refunded">Refunded</option>
                        <option value="Uncaptured">Uncaptured</option>
                        <option value="Cancelled">Cancelled</option>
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

          <button className={commonStyles.secondaryBtn}>
            <Upload size={14} /> Import
          </button>

          <div className={commonStyles.relative}>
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
                      size={12}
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

      <div className={commonStyles.tabs}>
        {["All", "Succeeded", "Refunded", "Uncaptured", "Cancelled"].map((s) => (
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

      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
          <Table
            columns={dynamicColumns}
            data={bookings}
            sortConfig={sortConfig}
            onSort={updateSort}
          />
        </div>
      </div>
      
      {totalPages >= 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={data?.totalItems || data?.totalBookings || bookings.length}
          onPageChange={setCurrentPage}
          itemName="bookings"
        />
      )}
    </div>
  );
};

export default BookingList;

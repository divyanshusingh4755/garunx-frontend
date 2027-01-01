import PermissionGuard from "../../components/RBAC/PermissionGuard";
import React, { useState, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchBookings } from "../../services/bookingServices";
import usersStyles from "../Users/users.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import { useNavigate, Link } from "react-router-dom";
import BOOKING_ENDPOINTS from "../../api/endpoints/booking";
import {
  Download,
  Filter,
  X,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Upload,
  ClipboardCheck,
} from "lucide-react";
import Table from "../../components/UI/Table/Table";
import Loader from "../../components/UI/Loader/Loader";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "../Location/locationList.module.css";
import listing from "../../styles/listing.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";
import { usePermission } from "../../hooks/usePermission";

const MASTER_COLUMN_CONFIGS = {
  bookingReference: { header: "ID", key: "bookingReference", width: "180px", minWidth: "120px" },
  customerName: { header: "CUSTOMER NAME", key: "customerName", width: "200px", minWidth: "180px" },
  createdAt: { header: "BOOKED ON", key: "createdAt", width: "120px", minWidth: "120px" },
  bookedBy: { header: "BOOKING MADE BY", key: "bookedBy", width: "180px", minWidth: "150px" },
  role: { header: "ROLE", key: "role", width: "150px", minWidth: "130px" },
  status: { header: "STATUS", key: "status", width: "150px", minWidth: "130px" },
  scheduledAt: { header: "SCHEDULED FOR", key: "scheduledAt", width: "180px", minWidth: "160px" },
};

const BookingList = () => {
  const { canAccess } = usePermission();

  const canExportBookings = canAccess("booking.read") && canAccess("booking.export");
  const navigate = useNavigate();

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
    "scheduledAt",
  ]);
  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // API Filter States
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
  const [tempFilters, setTempFilters] = useState({
    status: "",
    paymentStatus: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    status: "",
    paymentStatus: "",
  });

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["bookings", appliedFilters, sortConfig, currentPage, activeStatus],
    queryFn: async () => {
      const requestPage = (page) =>
        fetchBookings({
          searchTerm: appliedFilters.searchTerm || undefined,
          status: activeStatus !== "All" ? activeStatus : undefined,
          paymentStatus: appliedFilters.paymentStatus || undefined,
          sortBy: sortConfig.key,
          sortOrder: sortConfig.direction,
          page,
          limit: 17,
        });
      const result = await requestPage(currentPage);
      const lastPage = Math.max(1, result?.totalPages ?? 1);
      return currentPage > lastPage ? requestPage(lastPage) : result;
    },
  });

  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const pageToShow = Math.min(currentPage, totalPages);

  const bookings = useMemo(() => {
    const list = data?.data || data || [];
    if (!Array.isArray(list)) return [];

    return list.map((item) => ({
      ...item,
      customerName: item.customerDetails?.name || "—",
      bookedBy: item.bookedBy === "USER" ? item.userId?.fullName || item.userId?.email || "—" : "—",
      role: item.bookedBy || "—",
    }));
  }, [data]);

  const handleApplyFilters = () => {
    const normalizedSearch = quickSearch.trim();
    // Cancel any pending search and apply the current value.
    submitSearch(normalizedSearch);
    setAppliedFilters((previous) => ({
      ...previous,
      searchTerm: normalizedSearch,
      status: tempFilters.status,
      paymentStatus: tempFilters.paymentStatus,
    }));
    setActiveStatus(tempFilters.status || "All");
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    clearSearch();
    setTempFilters({ status: "", paymentStatus: "" });
    setAppliedFilters({ searchTerm: "", status: "", paymentStatus: "" });
    setActiveStatus("All");
    setCurrentPage(1);
    setShowFilters(false);
  };

  const updateSort = useCallback((key) => {
    setCurrentPage(1);
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const selection = useListingSelection(
    bookings,
    JSON.stringify([pageToShow, appliedFilters, sortConfig, activeStatus]),
    isFetching || isError,
  );

  const handleExport = () => {
    if (!canExportBookings || selection.disabled) {
      return;
    }

    return selection.runExport(BOOKING_ENDPOINTS.EXPORT_BOOKINGS, "bookingIds", "Bookings_Report");
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS).forEach((key) => {
      if (!visibleKeys.includes(key)) return;

      const config = {
        ...MASTER_COLUMN_CONFIGS[key],
        sortable: ["createdAt", "scheduledAt", "status", "bookingReference"].includes(key),
      };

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
          const isSuccess =
            val === "Succeeded" || val === "PAID" || val === "CONFIRMED" || val === "COMPLETED";

          let className = isSuccess ? usersStyles.statusActive : usersStyles.statusInactive;

          // Let's normalize display value
          let displayVal = val;
          displayVal = val?.replaceAll("_", " ") || "—";

          return (
            <span
              className={className}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                maxWidth: "120px",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title={val}
            >
              {isSuccess && (
                <span style={{ color: "green", fontWeight: "bold", flexShrink: 0 }}>✓</span>
              )}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{displayVal}</span>
            </span>
          );
        };
      } else if (key === "scheduledAt" || key === "createdAt") {
        config.render = (row) => (
          <span style={{ whiteSpace: "nowrap" }}>
            {row[key]
              ? new Date(row[key]).toLocaleDateString("en-US", {
                  month: "short",
                  day: "2-digit",
                  year: "2-digit",
                }) +
                ", " +
                new Date(row[key]).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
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
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Bookings</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <Link className={commonStyles.secondaryBtn} to="/bookings/review">
            <ClipboardCheck size={16} /> Booking review
          </Link>
          {canAccess("booking.config_read") && (
            <Link className={commonStyles.secondaryBtn} to="/bookings/settings">
              <Settings2 size={16} /> Coordinator selection
            </Link>
          )}
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search bookings"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                setTempFilters({
                  status: activeStatus === "All" ? "" : activeStatus,
                  paymentStatus: appliedFilters.paymentStatus,
                });
                setShowFilters(!showFilters);
                setShowColManager(false);
              }}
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
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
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
                        <option value="PENDING_PAYMENT">Pending Payment</option>
                        <option value="CONFIRMED">Confirmed</option>
                        <option value="ASSIGNMENT_PENDING">Assignment Pending</option>
                        <option value="ASSIGNED">Assigned</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CANCELLED">Cancelled</option>
                        <option value="EXPIRED">Expired</option>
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

          <PermissionGuard capabilities={["booking.read", "booking.export"]} match="ALL">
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
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {[
          "All",
          "PENDING_PAYMENT",
          "CONFIRMED",
          "ASSIGNMENT_PENDING",
          "ASSIGNED",
          "IN_PROGRESS",
          "COMPLETED",
          "CANCELLED",
          "EXPIRED",
        ].map((s) => (
          <button
            key={s.replaceAll("_", " ")}
            className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatus(s);
              setTempFilters((prev) => ({ ...prev, status: s === "All" ? "" : s }));
              setAppliedFilters((prev) => ({ ...prev, status: s === "All" ? "" : s }));
              setCurrentPage(1);
            }}
          >
            {s.replaceAll("_", " ")}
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
            data={bookings}
            sortConfig={sortConfig}
            onSort={updateSort}
          />
        </div>

        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={data?.total ?? 0}
              onPageChange={setCurrentPage}
              itemName="bookings"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default BookingList;

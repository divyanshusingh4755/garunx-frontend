import { usePermission } from "../../hooks/usePermission";
import listing from "../../styles/listing.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Filter,
  Download,
  X,
  ArrowLeft,
  Settings2,
  Tag,
  Star,
  User,
  Flag,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import { fetchAllReviews, moderateReview } from "../../services/reviewServices";
import usersStyles from "../Users/users.module.css";
import Table from "../../components/UI/Table/Table";
import Loader from "../../components/UI/Loader/Loader";
import Modal from "../../components/UI/Modal/Modal";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./manageReview.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";
import PermissionGuard from "../../components/RBAC/PermissionGuard";

const MASTER_COLUMN_CONFIGS = {
  user: { header: "User", key: "user", sortable: true },
  rating: { header: "Rating", key: "rating", sortable: true },
  comment: { header: "Comment", key: "comment" },
  date: { header: "Date", key: "date", sortable: true },
  status: { header: "Status", key: "status" },
};

const ManageReview = () => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedReview, setSelectedReview] = useState(null);

  // UI States
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");

  // Moderation States
  const [modModalOpen, setModModalOpen] = useState(false);
  const [modReviewId, setModReviewId] = useState(null);
  const [modAction, setModAction] = useState("FLAG");
  const [modReason, setModReason] = useState("");

  const moderateMutation = useMutation({
    mutationFn: ({ id, payload }) => moderateReview(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      toast.success(`Review ${modAction.toLowerCase()}ged successfully!`);
      setModModalOpen(false);
      setModReason("");
      setModReviewId(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || "Failed to moderate review");
    },
  });

  // Search & Filter States
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    rating: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    rating: "",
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
      setTempFilters((previous) => ({ ...previous, searchTerm: value }));
      setCurrentPage(1);
    },
  });

  const handleApplyFilters = () => {
    const searchTerm = tempFilters.searchTerm.trim();
    const nextFilters = { ...tempFilters, searchTerm };
    setQuickSearch(searchTerm);
    submitSearch(searchTerm);
    setAppliedFilters(nextFilters);
    setTempFilters(nextFilters);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    clearSearch();
    const reset = { searchTerm: "", rating: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const [sortConfig, setSortConfig] = useState({
    key: "date",
    direction: "desc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState(["user", "rating", "comment", "date", "status"]);

  // --- Fetch Data ---
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 17;

  const SORT_FIELD_MAP = {
    user: "reviewerName",
    rating: "rating",
    date: "createdAt",
  };

  const DIRECTION_MAP = {
    USER: "CUSTOMER_TO_COORDINATOR",
    COORDINATOR: "COORDINATOR_TO_CUSTOMER",
  };

  const requestParams = {
    page: currentPage,
    limit: itemsPerPage,

    isDeleted: false,

    searchTerm: appliedFilters.searchTerm || undefined,

    rating: appliedFilters.rating ? Number(appliedFilters.rating) : undefined,

    direction: DIRECTION_MAP[activeStatus] || undefined,

    sortBy: SORT_FIELD_MAP[sortConfig.key] || "createdAt",

    sortOrder: sortConfig.direction,
  };

  const {
    data: reviewsRes,
    isLoading,
    isFetching,
    refetch,
    isError: isReviewsError,
    error: reviewsError,
  } = useQuery({
    queryKey: ["reviews", "listing", requestParams],

    queryFn: () => fetchAllReviews(requestParams),
  });

  const paginatedData = Array.isArray(reviewsRes?.data) ? reviewsRes.data : [];

  const totalItems = Number(reviewsRes?.total ?? 0);

  const totalPages = Math.max(1, Number(reviewsRes?.totalPages ?? 0));

  const pageToShow = currentPage;

  useEffect(() => {
    if (reviewsRes && !isFetching && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [reviewsRes, isFetching, currentPage, totalPages]);

  if (isReviewsError) {
    console.error("Reviews API Error:", reviewsError);
  }

  // Handlers
  const handleView = (item) => {
    setSelectedReview(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedReview(null);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "user") {
        config.render = (row) => {
          const reviewer = row.reviewerId || {};
          return (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {reviewer.profileImage ? (
                <img
                  src={reviewer.profileImage}
                  alt=""
                  style={{ width: "32px", height: "32px", borderRadius: "50%", objectFit: "cover" }}
                />
              ) : (
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    background: "#e2e8f0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#64748b",
                  }}
                >
                  <User size={16} />
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span
                  className={styles.locationNameLink}
                  onClick={() => handleView(row)}
                  style={{ lineHeight: "1.2" }}
                >
                  {reviewer.fullName || "Anonymous"}
                </span>
              </div>
            </div>
          );
        };
      } else if (key === "rating") {
        config.render = (row) => (
          <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#f59e0b" }}>
            <span>{row.rating || row.stars || 0}</span>
            <Star size={14} fill="currentColor" />
          </div>
        );
      } else if (key === "comment") {
        config.render = (row) => {
          const txt = row.review || "";
          return (
            <div
              style={{
                maxWidth: "300px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                color: "#475569",
                fontSize: "13px",
              }}
            >
              {txt}
            </div>
          );
        };
      } else if (key === "date") {
        config.render = (row) => (
          <span style={{ fontSize: "13px", color: "#64748b" }}>
            {row.createdAt || row.date
              ? new Date(row.createdAt || row.date).toLocaleDateString()
              : "—"}
          </span>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const isRowActive = row.status !== false && row.isActive !== false;
          const isFlagged = row.moderationStatus === "FLAGGED";
          return (
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <span className={isRowActive ? usersStyles.statusActive : usersStyles.statusInactive}>
                {isRowActive ? "Published" : "Hidden"}
              </span>
              {isFlagged && (
                <span
                  style={{
                    fontSize: "10px",
                    background: "#fef2f2",
                    color: "#ef4444",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    border: "1px solid #fecaca",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <AlertTriangle size={10} /> Flagged
                </span>
              )}
            </div>
          );
        };
      }

      cols.push(config);
    });

    cols.push({
      header: "Actions",
      key: "actions",
      width: "100px",
      render: (row) => {
        const isFlagged = row.moderationStatus === "FLAGGED";
        return (
          <div className={commonStyles.actionBtns}>
            <button
              className={commonStyles.editBtn}
              hidden={!canAccess("review.moderate")}
              disabled={!canAccess("review.moderate")}
              title={isFlagged ? "Unflag Review" : "Flag Review"}
              style={{
                background: isFlagged ? "#f0fdf4" : "#fef2f2",
                color: isFlagged ? "#16a34a" : "#ef4444",
              }}
              onClick={(e) => {
                e.stopPropagation();
                setModAction(isFlagged ? "UNFLAG" : "FLAG");
                setModReviewId(row._id?.$oid || row._id || row.id);
                setModModalOpen(true);
              }}
            >
              {isFlagged ? <CheckCircle size={16} /> : <Flag size={16} />}
            </button>
          </div>
        );
      },
    });

    return cols;
  }, [visibleKeys, canAccess]);

  const selection = useListingSelection(
    paginatedData,

    JSON.stringify([pageToShow, activeStatus, appliedFilters, sortConfig]),

    isLoading || isFetching || isReviewsError,
  );

  const handleExport = () => selection.runExport("/review/export", "reviewIds", "Reviews_Report");

  if (view === "detail" && selectedReview) {
    return (
      <div className={styles.container}>
        <div className={styles.tableHeaderSection}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={styles.tableTitle}>Review Details</h2>
          </div>
        </div>

        <div className={styles.tabNav}>
          <span className={styles.activeTab}>Overview</span>
        </div>

        <div className={styles.detailViewContainer}>
          {[
            {
              label: "User",
              key: "user",
              value: selectedReview.reviewerId?.fullName || "Anonymous",
            },
            { label: "Role", key: "role", value: selectedReview.reviewerId?.role || "N/A" },
            { label: "Rating", key: "rating", value: `${selectedReview.rating || 0} Stars` },
            {
              label: "Date",
              key: "date",
              value: selectedReview.createdAt
                ? new Date(selectedReview.createdAt).toLocaleString()
                : "—",
            },
            {
              label: "Comment",
              key: "comment",
              value: selectedReview.review,
            },
          ].map((field) => (
            <div
              key={field.key}
              className={styles.detailRow}
              style={
                field.key === "comment" ? { gridColumn: "1 / -1", alignItems: "flex-start" } : {}
              }
            >
              <div
                className={styles.inlineRowWrapper}
                style={
                  field.key === "comment"
                    ? { flexDirection: "column", alignItems: "flex-start", width: "100%" }
                    : {}
                }
              >
                <label
                  className={styles.fieldLabel}
                  style={field.key === "comment" ? { marginBottom: "12px" } : {}}
                >
                  {field.label}
                </label>
                <div
                  className={styles.fieldValueWrapper}
                  style={field.key === "comment" ? { width: "100%" } : {}}
                >
                  {field.key === "comment" ? (
                    <div
                      className={styles.fieldValue}
                      style={{
                        flex: 1,
                        padding: "16px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {field.value || "No comment provided."}
                    </div>
                  ) : (
                    <span className={styles.fieldValue}>{field.value || "N/A"}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {isLoading && <Loader fullPage={true} text="Loading Reviews..." />}
      {isReviewsError && (
        <div
          style={{
            padding: "16px",
            background: "#fef2f2",
            color: "#dc2626",
            borderRadius: "8px",
            margin: "16px",
            border: "1px solid #fecaca",
          }}
        >
          ⚠️ Failed to load reviews. Please check your connection and try again.
        </div>
      )}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Review Management</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search reviews"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                if (!showFilters) {
                  submitSearch(quickSearch);
                }

                setShowFilters(!showFilters);
              }}
            >
              <Filter size={14} /> Filter
              {(appliedFilters.searchTerm || appliedFilters.rating) && (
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
                    <span>Filter Reviews</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Search Keyword</label>
                      <input
                        placeholder="Keyword in review"
                        value={tempFilters.searchTerm}
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, searchTerm: e.target.value })
                        }
                      />
                    </div>
                    <div className={styles.inputBox}>
                      <label>Rating</label>
                      <select
                        value={tempFilters.rating}
                        onChange={(e) => setTempFilters({ ...tempFilters, rating: e.target.value })}
                      >
                        <option value="">All Ratings</option>
                        <option value="5">5 Stars</option>
                        <option value="4">4 Stars</option>
                        <option value="3">3 Stars</option>
                        <option value="2">2 Stars</option>
                        <option value="1">1 Star</option>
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

          <PermissionGuard capabilities={["review.read_all", "review.export"]} match="ALL">
            <button
              className={commonStyles.secondaryBtn}
              disabled={selection.disabled}
              title={selection.title}
              onClick={handleExport}
            >
              <Download size={14} /> {selection.label}
            </button>
          </PermissionGuard>

          {/* Column Manager */}
          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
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
                          onChange={() => toggleColumn(key)}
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
        {["All", "USER", "COORDINATOR"].map((s) => (
          <button
            key={s}
            className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatus(s);
            }}
          >
            {s === "USER" ? "User" : s === "COORDINATOR" ? "Coordinator" : s}
          </button>
        ))}
      </div>

      <div className={`${commonStyles.card} ${listing.card}`}>
        {isReviewsError && (
          <div className={listing.errorState}>
            Unable to load records.{" "}
            <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>
              Retry
            </button>
          </div>
        )}
        <div className={`${listing.tableScroll} ${listing.selectionTable}`}>
          <Table
            loading={isLoading || isFetching}
            columns={[selection.column, ...dynamicColumns]}
            data={isReviewsError ? [] : paginatedData}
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
              itemName="reviews"
            />
          </div>
        )}
      </div>

      <Modal
        isOpen={modModalOpen && canAccess("review.moderate")}
        onClose={() => setModModalOpen(false)}
        title={modAction === "FLAG" ? "Flag Review" : "Unflag Review"}
      >
        <div style={{ padding: "20px", minWidth: "400px" }}>
          <p style={{ fontSize: "14px", color: "#475569", marginBottom: "16px" }}>
            {modAction === "FLAG"
              ? "Please provide a reason for flagging this review."
              : "Please provide a reason for unflagging this review."}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <label style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>Reason</label>
            <textarea
              style={{
                padding: "12px",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
                minHeight: "100px",
                fontSize: "14px",
                resize: "vertical",
              }}
              placeholder="Enter reason..."
              value={modReason}
              onChange={(e) => setModReason(e.target.value)}
            />
          </div>
          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}
          >
            <button
              style={{
                padding: "8px 16px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                background: "#fff",
                color: "#475569",
                cursor: "pointer",
              }}
              onClick={() => {
                setModModalOpen(false);
                setModReason("");
              }}
            >
              Cancel
            </button>
            <button
              style={{
                padding: "8px 16px",
                borderRadius: "6px",
                border: "none",
                background: modAction === "FLAG" ? "#ef4444" : "#1089cb",
                color: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
              disabled={moderateMutation.isPending || !modReason.trim()}
              onClick={() =>
                canAccess("review.moderate") &&
                moderateMutation.mutate({
                  id: modReviewId,
                  payload: { action: modAction, reason: modReason },
                })
              }
            >
              {moderateMutation.isPending ? "Submitting..." : "Submit"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ManageReview;

import { usePermission } from "../../hooks/usePermission";
import listing from "../../styles/listing.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import { collectPages, sortRows } from "../listingBatch.mjs";
import React, { useState, useMemo } from "react";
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
  AlertTriangle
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
    }
  });

  // Search & Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    rating: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    rating: "",
  });

  // Debounce Search Logic


  const handleApplyFilters = () => {
    setAppliedFilters(tempFilters);
    setCurrentPage(1);
    if (quickSearch !== tempFilters.searchTerm) {
      setQuickSearch(tempFilters.searchTerm);
    }
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    const reset = { searchTerm: "", rating: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setCurrentPage(1);
    setQuickSearch("");
    setShowFilters(false);
  };

  const [sortConfig, setSortConfig] = useState({
    key: "date",
    direction: "desc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "user",
    "rating",
    "comment",
    "date",
    "status",
  ]);

  // --- Fetch Data ---
  const { data: reviewsRes, isLoading, refetch, isError: isReviewsError, error: reviewsError } = useQuery({
    queryKey: ["reviews", "listing"],
    queryFn: () => collectPages(fetchAllReviews, { isDeleted: false }),
  });

  if (isReviewsError) {
    console.error("Reviews API Error:", reviewsError);
  }

  const filteredData = useMemo(() => {
    const list = Array.isArray(reviewsRes) ? reviewsRes : (reviewsRes?.data || []);
    if (!Array.isArray(list)) return [];

    // Apply Role Filter
    let filtered = list;
    if (activeStatus === "USER") {
      filtered = filtered.filter((r) => r.reviewerId?.role === "USER");
    } else if (activeStatus === "COORDINATOR") {
      filtered = filtered.filter((r) => r.reviewerId?.role === "COORDINATOR");
    }

    // Client-side search & rating filter (optional)
    if (appliedFilters.searchTerm) {
      const lowerTerm = appliedFilters.searchTerm.toLowerCase();
      filtered = filtered.filter(r =>
        r.review?.toLowerCase().includes(lowerTerm) ||
        r.reviewerId?.fullName?.toLowerCase().includes(lowerTerm)
      );
    }
    if (appliedFilters.rating) {
      filtered = filtered.filter(r => String(r.rating) === String(appliedFilters.rating));
    }

    return sortRows(filtered, sortConfig, (row, key) => key === "date" ? row.createdAt : key === "user" ? row.reviewerId?.fullName : row[key]);
  }, [reviewsRes, activeStatus, appliedFilters, sortConfig]);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 17;

  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));
  const pageToShow = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (pageToShow - 1) * itemsPerPage;
    return filteredData.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredData, pageToShow]);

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
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {reviewer.profileImage ? (
                <img src={reviewer.profileImage} alt="" style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <div style={{
                  width: '32px', height: '32px', borderRadius: '50%', background: '#e2e8f0',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b'
                }}>
                  <User size={16} />
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span
                  className={styles.locationNameLink}
                  onClick={() => handleView(row)}
                  style={{ lineHeight: '1.2' }}
                >
                  {reviewer.fullName || "Anonymous"}
                </span>
              </div>
            </div>
          );
        }
      } else if (key === "rating") {
        config.render = (row) => (
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#f59e0b' }}>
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
                fontSize: "13px"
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
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span className={isRowActive ? usersStyles.statusActive : usersStyles.statusInactive}>
                {isRowActive ? "Published" : "Hidden"}
              </span>
              {isFlagged && (
                <span style={{ fontSize: '10px', background: '#fef2f2', color: '#ef4444', padding: '2px 6px', borderRadius: '4px', border: '1px solid #fecaca', display: 'flex', alignItems: 'center', gap: '4px' }}>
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
              hidden={!canAccess("review.moderate")} disabled={!canAccess("review.moderate")} title={isFlagged ? "Unflag Review" : "Flag Review"}
              style={{ background: isFlagged ? '#f0fdf4' : '#fef2f2', color: isFlagged ? '#16a34a' : '#ef4444' }}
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
      }
    });

    return cols;
  }, [visibleKeys, canAccess]);

  const selection = useListingSelection(paginatedData, JSON.stringify([pageToShow, activeStatus, appliedFilters, sortConfig]), isLoading || isReviewsError);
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
            { label: "User", key: "user", value: selectedReview.reviewerId?.fullName || "Anonymous" },
            { label: "Role", key: "role", value: selectedReview.reviewerId?.role || "N/A" },
            { label: "Rating", key: "rating", value: `${selectedReview.rating || 0} Stars` },
            { label: "Date", key: "date", value: selectedReview.createdAt ? new Date(selectedReview.createdAt).toLocaleString() : "—" },
            {
              label: "Comment",
              key: "comment",
              value: selectedReview.review,
            },
          ].map((field) => (
            <div
              key={field.key}
              className={styles.detailRow}
              style={field.key === "comment" ? { gridColumn: "1 / -1", alignItems: "flex-start" } : {}}
            >
              <div className={styles.inlineRowWrapper} style={field.key === "comment" ? { flexDirection: "column", alignItems: "flex-start", width: "100%" } : {}}>
                <label className={styles.fieldLabel} style={field.key === "comment" ? { marginBottom: "12px" } : {}}>{field.label}</label>
                <div className={styles.fieldValueWrapper} style={field.key === "comment" ? { width: "100%" } : {}}>
                  {field.key === "comment" ? (
                    <div
                      className={styles.fieldValue}
                      style={{ flex: 1, padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', whiteSpace: 'pre-wrap' }}
                    >
                      {field.value || "No comment provided."}
                    </div>
                  ) : (
                    <span className={styles.fieldValue}>
                      {field.value || "N/A"}
                    </span>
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
        <div style={{ padding: "16px", background: "#fef2f2", color: "#dc2626", borderRadius: "8px", margin: "16px", border: "1px solid #fecaca" }}>
          ⚠️ Failed to load reviews. Please check your connection and try again.
        </div>
      )}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Review Management</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <div className={`${commonStyles.searchContainer} ${listing.search}`}>
            <input
              type="text"
              placeholder="Search reviews..."
              className={commonStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedFilters((prev) => ({ ...prev, searchTerm: quickSearch }));
                  setTempFilters((prev) => ({ ...prev, searchTerm: quickSearch }));
                  setCurrentPage(1);
                }
              }}
            />
          </div>

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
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
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, rating: e.target.value })
                        }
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
                    <button
                      className={commonStyles.resetBtn}
                      onClick={handleResetFilters}
                    >
                      Reset
                    </button>
                    <button
                      className={commonStyles.applyBtn}
                      onClick={handleApplyFilters}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={commonStyles.secondaryBtn} disabled={selection.disabled} title={selection.title} onClick={handleExport}>
            <Download size={14} /> {selection.label}
          </button>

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
        {isReviewsError && <div className={listing.errorState}>Unable to load records. <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>Retry</button></div>}
        <div className={`${listing.tableScroll} ${listing.selectionTable}`}>
          <Table
            loading={isLoading} columns={[selection.column, ...dynamicColumns]}
            data={isReviewsError ? [] : paginatedData}
            sortConfig={sortConfig}
            onSort={(key) =>
              setSortConfig((prev) => ({
                key,
                direction:
                  prev.key === key && prev.direction === "asc" ? "desc" : "asc",
              }))
            }
          />
        </div>
        {totalPages >= 1 && (
          <div className={listing.paginationShell}><Pagination
            currentPage={pageToShow}
            totalPages={totalPages}
            totalItems={filteredData.length}
            onPageChange={setCurrentPage}
            itemName="reviews"
          /></div>
        )}
      </div>

      <Modal
        isOpen={modModalOpen && canAccess("review.moderate")}
        onClose={() => setModModalOpen(false)}
        title={modAction === "FLAG" ? "Flag Review" : "Unflag Review"}
      >
        <div style={{ padding: '20px', minWidth: '400px' }}>
          <p style={{ fontSize: '14px', color: '#475569', marginBottom: '16px' }}>
            {modAction === "FLAG" ? "Please provide a reason for flagging this review." : "Please provide a reason for unflagging this review."}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Reason</label>
            <textarea
              style={{ padding: '12px', border: '1px solid #cbd5e1', borderRadius: '8px', minHeight: '100px', fontSize: '14px', resize: 'vertical' }}
              placeholder="Enter reason..."
              value={modReason}
              onChange={(e) => setModReason(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
            <button
              style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', color: '#475569', cursor: 'pointer' }}
              onClick={() => {
                setModModalOpen(false);
                setModReason("");
              }}
            >
              Cancel
            </button>
            <button
              style={{ padding: '8px 16px', borderRadius: '6px', border: 'none', background: modAction === "FLAG" ? '#ef4444' : '#1089cb', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
              disabled={moderateMutation.isPending || !modReason.trim()}
              onClick={() => canAccess("review.moderate") && moderateMutation.mutate({ id: modReviewId, payload: { action: modAction, reason: modReason } })}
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

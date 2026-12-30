import { usePermission } from "../../hooks/usePermission";
import detailUI from "../../styles/adminDetail.module.css";
import listing from "../../styles/listing.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import React, { useState, useMemo } from "react";
import {
  FAQ_LIST_QUERY_KEY,
  fetchCompleteFAQList,
  isQueryReason,
  filterFAQList,
} from "../faqListing.mjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Trash2,
  Pencil,
  Download,
  X,
  Settings2,
  UserCheck,
  ArrowLeft,
  Check,
} from "lucide-react";
import { updateFAQ, toggleFAQStatus } from "../../services/faqServices";
import usersStyles from "../Users/users.module.css";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import QueryReasonForm from "./QueryReasonForm";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "../Coupon/coupon.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";
import PermissionGuard from "../../components/RBAC/PermissionGuard";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Query Reason", key: "name", sortable: true },
  faqType: { header: "Type", key: "faqType", sortable: true },
  displayOrder: { header: "Display Order", key: "displayOrder", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageQueryReason = () => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedFAQ, setSelectedFAQ] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatusFilter, setActiveStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const {
    search: quickSearch,
    debouncedSearch: appliedSearch,
    setSearch: setQuickSearch,
    submitSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: () => {
      setCurrentPage(1);
    },
  });

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState(["name", "faqType", "displayOrder", "isActive"]);

  const [sortConfig, setSortConfig] = useState({
    key: "displayOrder",
    direction: "asc",
  });

  // --- Fetch Data ---
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: FAQ_LIST_QUERY_KEY,

    queryFn: fetchCompleteFAQList,

    staleTime: 30 * 1000,
  });

  // Complete Query Reasons dataset.
  const allQueryReasons = useMemo(() => {
    const rows = Array.isArray(data) ? data : [];

    return rows.filter(isQueryReason);
  }, [data]);

  // Filtered and sorted display dataset.
  const faqs = useMemo(() => {
    return filterFAQList(allQueryReasons, {
      searchTerm: appliedSearch,
      status: activeStatusFilter,
      sortConfig,
    });
  }, [allQueryReasons, appliedSearch, activeStatusFilter, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(faqs.length / 17));

  const pageToShow = Math.min(currentPage, totalPages);

  const pageRows = faqs.slice((pageToShow - 1) * 17, pageToShow * 17);

  const updateMutation = useMutation({
    mutationFn: (payload) => updateFAQ(selectedFAQ._id?.$oid || selectedFAQ._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({
        queryKey: ["faqs"],
      });
      const newData = updatedData.data || updatedData;
      setSelectedFAQ(newData);
      setEditingField(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleFAQStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["faqs"],
      });
    },
  });

  const handleEdit = (item) => {
    setSelectedFAQ(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedFAQ(null);
    setEditingField(null);
  };

  const handleInlineUpdate = (key) => {
    if (!canAccess("faq.update")) return;
    if (!editValue.toString().trim()) return toast.error("Value cannot be empty");

    if (key === "displayOrder") {
      const orderNum = Number(editValue);
      if (isNaN(orderNum) || orderNum < 1)
        return toast.error("Display order must be a valid number");
      const currentFaqType = selectedFAQ.faqType || "User";
      const isDuplicate = allQueryReasons.some(
        (item) =>
          item.displayOrder === orderNum &&
          (item.faqType || "User") === currentFaqType &&
          (item._id?.$oid || item._id) !== (selectedFAQ._id?.$oid || selectedFAQ._id),
      );
      if (isDuplicate)
        return toast.error(
          `Display order ${orderNum} is already assigned for ${currentFaqType} FAQs.`,
        );

      updateMutation.mutate({ ...selectedFAQ, displayOrder: orderNum });
      return;
    }

    const payload = {
      ...selectedFAQ,
      [key]: editValue,
      ...(key === "name" ? { name: editValue.trim(), question: editValue.trim() } : {}),
    };

    updateMutation.mutate(payload);
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS)
      .filter((key) => visibleKeys.includes(key))
      .forEach((key) => {
        const config = { ...MASTER_COLUMN_CONFIGS[key] };
        if (!config.key) return;

        if (key === "_id") {
          config.render = (row) => (
            <span className={styles.idText}>
              {(row._id?.$oid || row._id || "").slice(-5).toUpperCase()}
            </span>
          );
        } else if (key === "name") {
          config.render = (row) => (
            <span
              className={locationStyles.locationNameLink}
              onClick={() => handleEdit(row)}
              title={row.name || row.question || "N/A"}
              style={{
                display: "block",
                maxWidth: "650px",
                overflow: "hidden",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
              }}
            >
              {row.name || row.question || "N/A"}
            </span>
          );
        } else if (key === "faqType") {
          config.render = (row) => {
            let bg = "#e0f2fe";
            let color = "#0369a1";
            if (row.faqType === "Coordinator") {
              bg = "#fef3c7";
              color = "#92400e";
            } else if (row.faqType === "User_Query") {
              bg = "#dcfce7";
              color = "#15803d";
            } else if (row.faqType === "Coordinator_Query") {
              bg = "#f3e8ff";
              color = "#6b21a8";
            }
            return (
              <span
                style={{
                  padding: "4px 8px",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: "600",
                  background: bg,
                  color: color,
                }}
              >
                {(row.faqType || "User").replace("_", " ")}
              </span>
            );
          };
        } else if (key === "isActive") {
          config.render = (row) => (
            <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
              {row.isActive ? "Active" : "Inactive"}
            </span>
          );
        } else if (key === "createdAt") {
          config.render = (row) => (
            <span className={commonStyles.cellText}>
              {row[key] ? new Date(row[key]).toLocaleDateString("en-GB") : "N/A"}
            </span>
          );
        }

        cols.push(config);
      });

    cols.push({
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button className={commonStyles.editBtn} onClick={() => handleEdit(row)} title="Edit">
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            hidden={!canAccess("faq.status")}
            disabled={!canAccess("faq.status")}
            title={row.isActive ? "Deactivate" : "Activate"}
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (
                window.confirm(
                  `Are you sure you want to ${row.isActive ? "deactivate" : "activate"} this FAQ?`,
                )
              ) {
                if (canAccess("faq.status"))
                  statusMutation.mutate({ id, currentStatus: row.isActive });
              }
            }}
          >
            {row.isActive ? <Trash2 size={16} /> : <UserCheck size={16} color="#1089CB" />}
          </button>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, statusMutation, canAccess]);

  const selection = useListingSelection(
    pageRows,

    JSON.stringify([pageToShow, activeStatusFilter, appliedSearch, sortConfig]),

    isLoading || isFetching || isError,
  );
  const handleExport = () =>
    selection.runExport("/faq/export", "faqIds", "Query_Reasons_Report", {
      format: "queryReasons",
    });

  if (view === "detail" && selectedFAQ) {
    return (
      <div className={detailUI.container}>
        <div className={detailUI.tableCard}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={detailUI.tableTitle}>Query Reason Detail</h2>
          </div>

          <div className={detailUI.tabNav}>
            <span className={detailUI.activeTab}>Details</span>
          </div>

          <div className={detailUI.detailsContentWrapper}>
            <div className={detailUI.detailsGridContainer}>
              {/* Basic Fields */}
              {[
                {
                  label: "Query Reason",
                  key: "name",
                  value: selectedFAQ.name || selectedFAQ.question,
                },
                { label: "Display Order", key: "displayOrder", value: selectedFAQ.displayOrder },
                { label: "Type", key: "faqType", value: selectedFAQ.faqType || "User" },
              ].map((field) => (
                <div
                  key={field.key}
                  className={detailUI.detailRow}
                  style={
                    field.key === "name" || field.key === "answer" ? { gridColumn: "1 / -1" } : {}
                  }
                >
                  <div
                    className={detailUI.inlineRowWrapper}
                    style={{ alignItems: field.key === "answer" ? "flex-start" : "center" }}
                  >
                    <label className={detailUI.fieldLabel}>{field.label}</label>
                    <div className={detailUI.fieldValueWrapper} style={{ flex: 1 }}>
                      {editingField === field.key ? (
                        <div
                          className={detailUI.editInputGroup}
                          style={{
                            width: "100%",
                            maxWidth:
                              field.key === "answer" || field.key === "name" ? "100%" : "300px",
                          }}
                        >
                          {field.key === "answer" || field.key === "name" ? (
                            <textarea
                              className={detailUI.inlineInput}
                              style={{
                                width: "100%",
                                maxWidth: "100%",
                                minHeight: field.key === "answer" ? "100px" : "50px",
                                resize: "vertical",
                              }}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            />
                          ) : field.key === "faqType" ? (
                            <select
                              className={detailUI.inlineInput}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            >
                              <option value="User_Query">User Query</option>
                              <option value="Coordinator_Query">Coordinator Query</option>
                            </select>
                          ) : (
                            <input
                              className={detailUI.inlineInput}
                              type={field.key === "displayOrder" ? "number" : "text"}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                              onKeyDown={(e) => e.key === "Enter" && handleInlineUpdate(field.key)}
                            />
                          )}
                          <Check
                            size={16}
                            className={detailUI.saveIcon}
                            onClick={() => handleInlineUpdate(field.key)}
                          />
                          <X
                            size={16}
                            className={detailUI.cancelIcon}
                            onClick={() => setEditingField(null)}
                          />
                        </div>
                      ) : (
                        <div
                          className={detailUI.valueWithIcon}
                          style={{ width: "100%", justifyContent: "space-between" }}
                        >
                          <span
                            className={detailUI.fieldValue}
                            style={{
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-word",
                              fontWeight: 400,
                            }}
                          >
                            {field.value || "---"}
                          </span>
                          <Pencil
                            size={14}
                            className={detailUI.editIconSmall}
                            style={{ flexShrink: 0 }}
                            onClick={() => {
                              if (!canAccess("faq.update")) return;
                              setEditingField(field.key);
                              setEditValue(field.value ?? "");
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === "form") {
    return (
      <div className={commonStyles.container}>
        <div className={commonStyles.header}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button onClick={() => setView("list")} className={commonStyles.backBtn}>
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className={commonStyles.pageTitle}>
                {selectedFAQ ? "Edit Query Reason" : "Create New Query Reason"}
              </h1>
              <p className={commonStyles.pageSubtitle}>
                Manage query reasons for user and coordinator
              </p>
            </div>
          </div>
        </div>
        <div className={commonStyles.content}>
          <QueryReasonForm
            editData={selectedFAQ}
            existingData={allQueryReasons}
            onClose={() => setView("list")}
            onSuccess={() => {
              setView("list");
              setSelectedFAQ(null);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {isLoading && <Loader fullPage={true} text="Loading Query Reasons..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Manage Query Reasons</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search query reasons"
            maxLength={200}
            className={listing.search}
          />

          <PermissionGuard capabilities={["faq.read", "faq.export"]} match="ALL">
            <button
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

          {canAccess("faq.create") && (
            <button
              className={commonStyles.primaryBtn}
              onClick={() => {
                if (!canAccess("faq.create")) return;
                setSelectedFAQ(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={16} /> Add Reason
            </button>
          )}
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatusFilter === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatusFilter(s);
              setCurrentPage(1);
            }}
          >
            {s}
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
        <div className={`${listing.tableScroll} ${listing.selectionTable}`}>
          <Table
            loading={isLoading || isFetching}
            columns={[selection.column, ...dynamicColumns]}
            data={isError ? [] : pageRows}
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
              totalItems={faqs.length}
              onPageChange={setCurrentPage}
              itemName="reasons"
            />
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen && (selectedFAQ ? canAccess("faq.update") : canAccess("faq.create"))}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedFAQ(null);
        }}
        title={selectedFAQ ? "Update Query Reason" : "Add New Query Reason"}
      >
        <QueryReasonForm
          editData={selectedFAQ}
          existingData={allQueryReasons}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedFAQ(null);
          }}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ["faqs"] })}
        />
      </Modal>
    </div>
  );
};

export default ManageQueryReason;

import React, { useState, useMemo, useEffect } from "react";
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
import {
  fetchFAQs,
  removeFAQ,
  updateFAQ,
  toggleFAQStatus,
} from "../../services/faqServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import QueryReasonForm from "./QueryReasonForm";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "../Coupon/coupon.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Name", key: "name", sortable: true },
  question: { header: "Question", key: "question", sortable: true },
  faqType: { header: "Type", key: "faqType", sortable: true },
  displayOrder: { header: "Display Order", key: "displayOrder", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageQueryReason = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedFAQ, setSelectedFAQ] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatusFilter, setActiveStatusFilter] = useState("All");
  const [quickSearch, setQuickSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Debounce Search Logic
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setAppliedSearch(quickSearch);
      setCurrentPage(1);
    }, 800);
    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "question",
    "faqType",
    "displayOrder",
    "isActive",
  ]);

  const [sortConfig, setSortConfig] = useState({
    key: "displayOrder",
    direction: "asc",
  });

  // --- Fetch Data ---
  const { data, isLoading } = useQuery({
    queryKey: ["faqs", appliedSearch, sortConfig, activeStatusFilter, currentPage],
    queryFn: () =>
      fetchFAQs({
        search: appliedSearch || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        isActive: activeStatusFilter === "Active" ? true : activeStatusFilter === "Inactive" ? false : undefined,
        page: currentPage,
        limit: 10
      }),
  });

  const faqs = useMemo(() => {
    const list = Array.isArray(data) ? data : (data?.data || []);
    // Only show Query Reasons
    let filteredList = list.filter(item => item.faqType === "User_Query" || item.faqType === "Coordinator_Query");
    
    if (activeStatusFilter === "Active") {
      return filteredList.filter(c => c.isActive !== false);
    }
    if (activeStatusFilter === "Inactive") {
      return filteredList.filter(c => c.isActive === false);
    }
    return filteredList;
  }, [data, activeStatusFilter]);

  const totalPages = data?.totalPages || 1;

  const deleteMutation = useMutation({
    mutationFn: removeFAQ,
    onSuccess: () => queryClient.invalidateQueries(["faqs"]),
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateFAQ(selectedFAQ._id?.$oid || selectedFAQ._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["faqs"]);
      const newData = updatedData.data || updatedData;
      setSelectedFAQ(newData);
      setEditingField(null);
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleFAQStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["faqs"]);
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
    if (!editValue.toString().trim()) return toast.error("Value cannot be empty");

    if (key === "displayOrder") {
      const orderNum = Number(editValue);
      if (isNaN(orderNum) || orderNum < 1) return toast.error("Display order must be a valid number");
      const currentFaqType = selectedFAQ.faqType || "User";
      const isDuplicate = faqs.some(
        (item) => item.displayOrder === orderNum && (item.faqType || "User") === currentFaqType && (item._id?.$oid || item._id) !== (selectedFAQ._id?.$oid || selectedFAQ._id)
      );
      if (isDuplicate) return toast.error(`Display order ${orderNum} is already assigned for ${currentFaqType} FAQs.`);
      
      updateMutation.mutate({ ...selectedFAQ, displayOrder: orderNum });
      return;
    }

    const payload = {
      ...selectedFAQ,
      [key]: editValue
    };

    updateMutation.mutate(payload);
  };

  const handleExport = () => {
    exportToCSV(faqs, "FAQs_Report", visibleKeys);
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS).filter(key => visibleKeys.includes(key)).forEach((key) => {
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
            title={row.name}
          >
            {row.name || "N/A"}
          </span>
        );
      } else if (key === "question") {
        config.render = (row) => (
          <span
            className={locationStyles.locationNameLink}
            onClick={() => handleEdit(row)}
            title={row.question}
          >
            {row.question.length > 50 ? row.question.substring(0, 50) + "..." : row.question}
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
            <span style={{ 
              padding: "4px 8px", 
              borderRadius: "4px", 
              fontSize: "12px",
              fontWeight: "600",
              background: bg,
              color: color
            }}>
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
          <button
            className={commonStyles.editBtn}
            onClick={() => handleEdit(row)}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            title={row.isActive ? "Deactivate" : "Activate"}
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (window.confirm(`Are you sure you want to ${row.isActive ? 'deactivate' : 'activate'} this FAQ?`)) {
                statusMutation.mutate({ id, currentStatus: row.isActive });
              }
            }}
          >
            {row.isActive ? (
              <Trash2 size={16} />
            ) : (
              <UserCheck size={16} color="#1089CB" />
            )}
          </button>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, statusMutation]);

  if (view === "detail" && selectedFAQ) {
    return (
      <div className={locationStyles.container}>
        <div className={locationStyles.tableCard}>
          <div
            style={{
              display: "flex",
              gap: "15px",
              alignItems: "center",
              marginBottom: "20px",
            }}
          >
            <button
              onClick={handleBackToList}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                padding: "8px 12px",
                background: "#f4f7fe",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                color: "#1b2559",
                fontWeight: 600,
              }}
            >
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={locationStyles.tableTitle}>FAQ Detail</h2>
          </div>

          <div className={locationStyles.tabNav}>
            <span className={locationStyles.activeTab}>Details</span>
          </div>

          <div className={locationStyles.detailsContentWrapper}>
            <div
              className={locationStyles.detailsGridContainer}
              style={{
                padding: "10px 0",
                border: "none",
                background: "transparent",
                boxShadow: "none",
                gridTemplateColumns: "1fr 1fr", 
                gap: "0 60px"
              }}
            >
              {/* Basic Fields */}
              {[
                { label: "Name", key: "name", value: selectedFAQ.name },
                { label: "Display Order", key: "displayOrder", value: selectedFAQ.displayOrder },
                { label: "Type", key: "faqType", value: selectedFAQ.faqType || "User" },
                { label: "Question", key: "question", value: selectedFAQ.question },
                { label: "Answer", key: "answer", value: selectedFAQ.answer },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow} style={(field.key === "question" || field.key === "answer") ? { gridColumn: "1 / -1" } : {}}>
                  <div className={locationStyles.inlineRowWrapper} style={{ alignItems: field.key === "answer" ? "flex-start" : "center" }}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper} style={{ flex: 1 }}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup} style={{ width: "100%", maxWidth: field.key === "answer" || field.key === "question" ? "100%" : "300px" }}>
                           {field.key === "answer" || field.key === "question" ? (
                             <textarea
                               className={locationStyles.inlineInput}
                               style={{ width: "100%", maxWidth: "100%", minHeight: field.key === "answer" ? "100px" : "50px", resize: "vertical" }}
                               value={editValue}
                               onChange={(e) => setEditValue(e.target.value)}
                               autoFocus
                             />
                          ) : field.key === "faqType" ? (
                             <select
                               className={locationStyles.inlineInput}
                               value={editValue}
                               onChange={(e) => setEditValue(e.target.value)}
                               autoFocus
                             >
                               <option value="User">User</option>
                               <option value="Coordinator">Coordinator</option>
                               <option value="User_Query">User Query</option>
                               <option value="Coordinator_Query">Coordinator Query</option>
                             </select>
                          ) : (
                             <input
                               className={locationStyles.inlineInput}
                               type={field.key === "displayOrder" ? "number" : "text"}
                               value={editValue}
                               onChange={(e) => setEditValue(e.target.value)}
                               autoFocus
                               onKeyDown={(e) => e.key === "Enter" && handleInlineUpdate(field.key)}
                             />
                          )}
                          <Check
                            size={16}
                            className={locationStyles.saveIcon}
                            onClick={() => handleInlineUpdate(field.key)}
                          />
                          <X
                            size={16}
                            className={locationStyles.cancelIcon}
                            onClick={() => setEditingField(null)}
                          />
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon} style={{ width: "100%", justifyContent: "space-between" }}>
                          <span className={locationStyles.fieldValue} style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", fontWeight: 400 }}>
                            {field.value || "---"}
                          </span>
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            style={{ flexShrink: 0 }}
                            onClick={() => {
                              setEditingField(field.key);
                              setEditValue(selectedFAQ[field.key]);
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
          <div className={commonStyles.titleGroup}>
            <button
              onClick={() => setView("list")}
              className={commonStyles.ghostBtn}
            >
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
            existingData={faqs}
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
    <div className={commonStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading Query Reasons..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Manage Query Reasons</h1>

        <div className={commonStyles.actions}>
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={commonStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
            />
          </div>

          <button className={commonStyles.secondaryBtn} onClick={handleExport}>
            <Download size={14} /> Export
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
                              prev.includes(key)
                                ? prev.filter((k) => k !== key)
                                : [...prev, key]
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

          <button
            className={commonStyles.primaryBtn}
            onClick={() => {
              setSelectedFAQ(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> Add Reason
          </button>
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

      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
          <Table
            columns={dynamicColumns}
            data={faqs}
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
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={data?.total || faqs.length}
            onPageChange={setCurrentPage}
            itemName="reasons"
          />
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedFAQ(null);
        }}
        title={selectedFAQ ? "Update Query Reason" : "Add New Query Reason"}
      >
        <QueryReasonForm
          editData={selectedFAQ}
          existingData={faqs}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedFAQ(null);
          }}
          onSuccess={() => queryClient.invalidateQueries(["faqs"])}
        />
      </Modal>
    </div>
  );
};

export default ManageQueryReason;

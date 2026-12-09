import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Filter,
  Download,
  X,
  Settings2,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Check,
} from "lucide-react";
import {
  fetchPolicies,
  removePolicy,
  updatePolicy,
  togglePolicyStatus,
} from "../../services/policyServices";
import usersStyles from "../Users/users.module.css";
import { exportDataAPI, extractExportId } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import PolicyForm from "./PolicyForm";
import Pagination from "../../components/UI/Pagination/Pagination";
import RichTextEditor from "../../components/UI/RichTextEditor";
import styles from "./policy.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  title: { header: "Title", key: "title", sortable: true },
  type: { header: "Type", key: "type", sortable: true },
  userType: { header: "User Type", key: "userType", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManagePolicy = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedPolicy, setSelectedPolicy] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatusFilter, setActiveStatusFilter] = useState("All");
  const [quickSearch, setQuickSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Debounce Search Logic
  

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState([
    "title",
    "type",
    "userType",
    "isActive",
    "createdAt",
  ]);

  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // --- Fetch Data ---
  const { data, isLoading } = useQuery({
    queryKey: ["policies", appliedSearch, sortConfig, activeStatusFilter, currentPage],
    queryFn: () =>
      fetchPolicies({
        search: appliedSearch || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        isActive: activeStatusFilter === "Active" ? true : activeStatusFilter === "Inactive" ? false : undefined,
        page: currentPage,
        limit: 10
      }),
  });

  const policies = useMemo(() => {
    const list = Array.isArray(data) ? data : (data?.data || []);
    if (activeStatusFilter === "Active") {
      return list.filter(p => p.isActive !== false);
    }
    if (activeStatusFilter === "Inactive") {
      return list.filter(p => p.isActive === false);
    }
    return list;
  }, [data, activeStatusFilter]);

  const totalPages = data?.totalPages || 1;

  const updateMutation = useMutation({
    mutationFn: (payload) => updatePolicy(selectedPolicy._id?.$oid || selectedPolicy._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["policies"]);
      const newData = updatedData.data || updatedData;
      setSelectedPolicy(newData);
      setEditingField(null);
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => togglePolicyStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["policies"]);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: removePolicy,
    onSuccess: () => {
      queryClient.invalidateQueries(["policies"]);
    },
  });

  const handleEdit = (item) => {
    setSelectedPolicy(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedPolicy(null);
    setEditingField(null);
  };

  const handleInlineUpdate = (key) => {
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      ...selectedPolicy,
      [key]: editValue
    };

    updateMutation.mutate(payload);
  };

  const handleExport = () => {
    exportDataAPI("/policy/export", { policyIds: policies.map(extractExportId).filter(Boolean) }, "Policies_Report");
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
      } else if (key === "title") {
        config.render = (row) => (
          <span
            className={styles.policyNameLink}
            onClick={() => handleEdit(row)}
          >
            {row.title}
          </span>
        );
      } else if (key === "isActive") {
        config.render = (row) => (
          <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
            {row.isActive ? "Active" : "Inactive"}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => (
          <span className={commonStyles.cellText}>
            {row.createdAt ? new Date(row.createdAt).toLocaleDateString("en-GB") : "N/A"}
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
            onClick={() => {
                setSelectedPolicy(row);
                setIsModalOpen(true);
            }}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            title={row.isActive ? "Deactivate" : "Activate"}
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (window.confirm(`Are you sure you want to ${row.isActive ? 'deactivate' : 'activate'} this policy?`)) {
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

  if (view === "detail" && selectedPolicy) {
    return (
      <div className={commonStyles.pageContainer}>
        <div className={commonStyles.card}>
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
              className={commonStyles.backBtn}
            >
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={commonStyles.title}>Policy Details</h2>
          </div>

          <div className={locationStyles.tabNav}>
            <span className={locationStyles.activeTab}>Details</span>
          </div>

          <div className={locationStyles.detailsContentWrapper}>
            <div
              className={locationStyles.detailsGridContainer}
              style={{
                padding: "0 25px",
                border: "none",
                background: "transparent",
                boxShadow: "none",
              }}
            >
              {[
                { label: "Policy Title", key: "title", value: selectedPolicy.title },
                { label: "Type", key: "type", value: selectedPolicy.type || "TERMS" },
                { label: "User Type", key: "userType", value: selectedPolicy.userType || "User" },
                { label: "Content", key: "content", value: selectedPolicy.content },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
                          {field.key === "type" ? (
                            <select
                              className={locationStyles.inlineInput}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            >
                              <option value="TERMS">Terms and Conditions</option>
                              <option value="PRIVACY">Privacy Policy</option>
                              <option value="REFUND">Refund Policy</option>
                            </select>
                          ) : field.key === "userType" ? (
                            <select
                              className={locationStyles.inlineInput}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            >
                              <option value="User">User</option>
                              <option value="Coordinator">Coordinator</option>
                            </select>
                          ) : field.key === "content" ? (
                            <div style={{ width: "100%", position: "relative" }}>
                              <RichTextEditor
                                value={editValue}
                                onChange={(val) => setEditValue(val)}
                              />
                            </div>
                          ) : (
                            <input
                              className={locationStyles.inlineInput}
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
                        <div className={locationStyles.valueWithIcon}>
                          <span className={locationStyles.fieldValue} style={field.key === "content" ? { maxHeight: "200px", overflowY: "auto", display: "block" } : {}}>
                            {field.key === "content" ? (
                              <div dangerouslySetInnerHTML={{ __html: field.value || "---" }} />
                            ) : (
                              field.value || "---"
                            )}
                          </span>
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            onClick={() => {
                              setEditingField(field.key);
                              setEditValue(selectedPolicy[field.key]);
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

  return (
    <div className={commonStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading Policies..." />}

      <div className={commonStyles.header}>
        <h2 className={commonStyles.title}>Policy Management</h2>

        <div className={commonStyles.actions}>
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Search policies..."
              className={commonStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedSearch(quickSearch);
                  if (typeof setPage === 'function') setPage(1);
                  if (typeof setCurrentPage === 'function') setCurrentPage(1);
                }
              }}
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
              setSelectedPolicy(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> Add Policy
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
          data={policies}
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
            totalItems={data?.total || policies.length}
            onPageChange={setCurrentPage}
            itemName="policies"
          />
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedPolicy(null);
        }}
        title={selectedPolicy ? "Update Policy" : "Add New Policy"}
      >
        <PolicyForm
          editData={selectedPolicy}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedPolicy(null);
          }}
          onSuccess={() => queryClient.invalidateQueries(["policies"])}
        />
      </Modal>
    </div>
  );
};

export default ManagePolicy;

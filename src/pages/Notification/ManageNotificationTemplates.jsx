import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Trash2,
  Pencil,
  Download,
  X,
  Settings2,
  Check,
} from "lucide-react";
import {
  fetchNotificationTemplates,
  removeNotificationTemplate,
  updateNotificationTemplate
} from "../../services/notificationServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import Pagination from "../../components/UI/Pagination/Pagination";
import NotificationTemplateForm from "./NotificationTemplateForm";
import commonStyles from "../../styles/manageLayout.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  code: { header: "Code", key: "code", sortable: true },
  title: { header: "Title", key: "title", sortable: true },
  type: { header: "Type", key: "type", sortable: true },
  category: { header: "Category", key: "category", sortable: true },
  preferenceMode: { header: "Preference Mode", key: "preferenceMode", sortable: true },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageNotificationTemplates = () => {
  const queryClient = useQueryClient();
  const [selectedTemplate, setSelectedTemplate] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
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

  const [visibleKeys, setVisibleKeys] = useState([
    "code",
    "title",
    "type",
    "category",
    "isActive",
  ]);

  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // --- Fetch Data ---
  const { data, isLoading } = useQuery({
    queryKey: ["notificationTemplates", appliedSearch, currentPage],
    queryFn: () =>
      fetchNotificationTemplates({
        search: appliedSearch || undefined,
        page: currentPage,
        limit: 10
      }),
  });

  const templates = useMemo(() => {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    
    // Check known common fields
    if (data.data && Array.isArray(data.data)) return data.data;
    if (data.templates && Array.isArray(data.templates)) return data.templates;
    if (data.data?.templates && Array.isArray(data.data.templates)) return data.data.templates;
    if (data.data?.data && Array.isArray(data.data.data)) return data.data.data;
    if (data.results && Array.isArray(data.results)) return data.results;
    if (data.content && Array.isArray(data.content)) return data.content;

    // Aggressive fallback: find any array inside the top-level object or data object
    const findArray = (obj) => {
      if (!obj || typeof obj !== 'object') return null;
      for (const key in obj) {
        if (Array.isArray(obj[key])) return obj[key];
      }
      return null;
    };
    
    return findArray(data.data) || findArray(data) || [];
  }, [data]);

  const totalPages = data?.totalPages || data?.data?.totalPages || 1;
  const totalItems = data?.totalItems || data?.totalCount || data?.data?.totalItems || templates.length;

  const deleteMutation = useMutation({
    mutationFn: removeNotificationTemplate,
    onSuccess: () => queryClient.invalidateQueries(["notificationTemplates"]),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateNotificationTemplate(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["notificationTemplates"]);
    },
  });

  const handleExport = () => {
    exportToCSV(templates, "Notification_Templates_Report", visibleKeys);
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS).filter(key => visibleKeys.includes(key)).forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "code") {
        config.render = (row) => (
          <span
            className={locationStyles.locationNameLink}
            onClick={() => {
              setSelectedTemplate(row);
              setIsModalOpen(true);
            }}
            title={row.code}
          >
            {row.code || "N/A"}
          </span>
        );
      } else if (key === "isActive") {
        config.render = (row) => (
          <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
            {row.isActive ? "Active" : "Inactive"}
          </span>
        );
      } else if (key === "preferenceMode") {
        config.render = (row) => (
           <span style={{ 
              padding: "4px 8px", 
              borderRadius: "4px", 
              fontSize: "12px",
              fontWeight: "600",
              background: row.preferenceMode === "MANDATORY" ? "#fef3c7" : "#e0f2fe",
              color: row.preferenceMode === "MANDATORY" ? "#92400e" : "#0369a1"
            }}>
              {row.preferenceMode || "OPTIONAL"}
            </span>
        )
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
            onClick={() => {
              setSelectedTemplate(row);
              setIsModalOpen(true);
            }}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
          
          <button
            className={commonStyles.editBtn}
            style={{ color: "#1089CB", background: "#e0f2fe" }}
            title="Send Push Notification"
            onClick={async () => {
              if (window.confirm(`Are you sure you want to send this push notification?`)) {
                try {
                  const { sendPushNotification } = await import("../../services/notificationServices");
                  await sendPushNotification({
                    title: row.pushTitle || row.title || "Notification",
                    message: row.pushMessage || row.message || "Notification generated from system",
                    type: row.type || "SYSTEM",
                    audience: "USER"
                  });
                } catch (err) {
                  // Handled by toast in service
                }
              }
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
          </button>

          <button
            className={commonStyles.editBtn}
            style={{ color: "#f59e0b", background: "#fef3c7" }}
            title="Retry Push Notification"
            onClick={async () => {
              const id = row._id?.$oid || row._id || row.id || row.code;
              if (window.confirm(`Are you sure you want to retry pushing this notification?`)) {
                try {
                  const { retryPushNotification } = await import("../../services/notificationServices");
                  await retryPushNotification(id);
                } catch (err) {
                  // Handled by toast in service
                }
              }
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
          </button>

          <button
            className={commonStyles.deleteBtn}
            title="Delete Notification"
            onClick={() => {
              const id = row._id?.$oid || row._id || row.id;
              if (window.confirm(`Are you sure you want to completely delete this notification?`)) {
                deleteMutation.mutate(id);
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, statusMutation]);

  return (
    <div className={commonStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading Templates..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Notification Templates</h1>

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
        </div>
      </div>

      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
          <Table
            columns={dynamicColumns}
            data={templates}
            sortConfig={sortConfig}
            onSort={(key) =>
              setSortConfig((prev) => ({
                key,
                direction:
                  prev.key === key && prev.direction === "asc" ? "desc" : "asc",
              }))
            }
          />
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            itemName="Templates"
          />
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedTemplate(null);
        }}
        title="Update Template"
      >
        <NotificationTemplateForm
          templateId={selectedTemplate?._id?.$oid || selectedTemplate?._id || selectedTemplate?.id || selectedTemplate?.code || null}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedTemplate(null);
          }}
          onSuccess={() => queryClient.invalidateQueries(["notificationTemplates"])}
        />
      </Modal>
    </div>
  );
};

export default ManageNotificationTemplates;

import listing from "../../styles/listing.module.css";
import local from "./notificationList.module.css";
import { extractExportId } from "../../utils/exportUtils";
import { collectPages, sortRows, matchesSearch } from "../listingBatch.mjs";
import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Pencil,
  Download,
  X,
  Settings2,
  Check,
} from "lucide-react";
import {
  fetchNotificationTemplates,
} from "../../services/notificationServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";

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
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["notificationTemplates"],
    queryFn: () => collectPages(fetchNotificationTemplates),
  });

  const templates = useMemo(() => {
    if (!data) return [];

    const findArray = (obj) => {
      if (!obj || typeof obj !== 'object') return null;
      for (const key in obj) {
        if (Array.isArray(obj[key])) return obj[key];
      }
      return null;
    };

    let list = [];
    if (Array.isArray(data)) list = data;
    else if (data.data && Array.isArray(data.data)) list = data.data;
    else if (data.templates && Array.isArray(data.templates)) list = data.templates;
    else if (data.data?.templates && Array.isArray(data.data.templates)) list = data.data.templates;
    else if (data.data?.data && Array.isArray(data.data.data)) list = data.data.data;
    else if (data.results && Array.isArray(data.results)) list = data.results;
    else if (data.content && Array.isArray(data.content)) list = data.content;
    else list = findArray(data.data) || findArray(data) || [];

    return sortRows(list.filter(row => matchesSearch(row, appliedSearch, ["code", "title", "type", "category", "message"])), sortConfig);
  }, [data, appliedSearch, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(templates.length / 17));
  const totalItems = templates.length;
  const pageRows = templates.slice((currentPage - 1) * 17, currentPage * 17);



  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS).filter(key => visibleKeys.includes(key)).forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "code") {
        config.render = (row) => (
          <span
            className={`${locationStyles.locationNameLink} ${local.code}`}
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
        <div className={`${commonStyles.actionBtns} ${local.actions}`}>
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
                    type: row.type || "SYSTEM"
                  });
                } catch (error) {
                  toast.error(error?.response?.data?.message || error?.message || "Unable to send push notification");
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
                } catch (error) {
                  toast.error(error?.response?.data?.message || error?.message || "Unable to retry push notification");
                }
              }
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
          </button>


        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys]);

  const scope = JSON.stringify([currentPage, appliedSearch, sortConfig]);
  const [selected, setSelected] = useState({ scope: "", ids: [] });
  const ids = pageRows.map(extractExportId).filter(Boolean);
  const selectedIds = selected.scope === scope ? selected.ids.filter(id => ids.includes(id)) : [];
  const allSelected = ids.length > 0 && selectedIds.length === ids.length;
  const disabled = isLoading || isError || !pageRows.length;
  const selection = {
    disabled,
    title: selectedIds.length ? "Export selected records" : "Export current page",
    label: selectedIds.length ? `Export (${selectedIds.length})` : "Export",
    column: {
      key: "__selection", width: "40px",
      header: <input type="checkbox" aria-label="Select all templates on this page" checked={allSelected}
        disabled={disabled || !ids.length} ref={el => { if (el) el.indeterminate = selectedIds.length > 0 && !allSelected; }}
        onChange={e => setSelected({ scope, ids: e.target.checked ? ids : [] })} />,
      render: row => {
        const id = extractExportId(row); return <input type="checkbox" aria-label={`Select ${row.code || "template"}`}
          checked={!!id && selectedIds.includes(id)} disabled={disabled || !id}
          onChange={e => setSelected({ scope, ids: e.target.checked ? [...new Set([...selectedIds, id])] : selectedIds.filter(value => value !== id) })} />;
      }
    }
  };
  const handleExport = () => {
    if (!disabled) exportToCSV(selectedIds.length ? pageRows.filter(row => selectedIds.includes(extractExportId(row))) : pageRows, "Notification_Templates_Report", visibleKeys);
  };
  useEffect(() => { setSelected({ scope, ids: [] }); }, [scope]);
  useEffect(() => { if (!isLoading && !isError && currentPage > Math.max(1, totalPages)) setCurrentPage(Math.max(1, totalPages)); }, [currentPage, totalPages, isLoading, isError]);
  useEffect(() => { setCurrentPage(1); }, [appliedSearch, sortConfig]);

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>


      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Notification Templates</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <div className={`${commonStyles.searchContainer} ${listing.search}`}>
            <input
              type="text"
              placeholder="Quick Search..."
              aria-label="Search notification templates"
              title="Press Enter to search"
              className={commonStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedSearch(quickSearch);
                  setCurrentPage(1);
                }
              }}
            />
          </div>

          <button className={commonStyles.primaryBtn} onClick={() => { setSelectedTemplate(null); setIsModalOpen(true); }}>
            <Plus size={14} /> Create Template
          </button>

          <button className={commonStyles.secondaryBtn} disabled={selection.disabled} title={selection.title} onClick={handleExport}>
            <Download size={14} /> {selection.label}
          </button>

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

      <div className={`${commonStyles.card} ${listing.card} ${local.card}`}>
        {isError && <div className={listing.errorState}>Unable to load records. <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>Retry</button></div>}
        <div className={`${listing.tableScroll} ${listing.selectionTable} ${local.table}`}>
          <Table
            loading={isLoading} columns={[selection.column, ...dynamicColumns]}
            data={isError ? [] : pageRows}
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
        <div className={listing.paginationShell}><Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          onPageChange={setCurrentPage}
          itemName="Templates"
        /></div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedTemplate(null);
        }}
        title={selectedTemplate ? "Update Template" : "Create Template"}
      >
        <NotificationTemplateForm
          templateId={selectedTemplate?._id?.$oid || selectedTemplate?._id || selectedTemplate?.id || selectedTemplate?.code || null}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedTemplate(null);
          }}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ["notificationTemplates"] })}
        />
      </Modal>
    </div>
  );
};

export default ManageNotificationTemplates;

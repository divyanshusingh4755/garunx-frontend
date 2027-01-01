import { useAuth } from "../../hooks/useAuth";
import { usePermission } from "../../hooks/usePermission";
import listing from "../../styles/listing.module.css";
import local from "./notificationList.module.css";
import { collectPages, sortRows, matchesSearch } from "../listingBatch.mjs";
import React, { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Download, X, Settings2, Send } from "lucide-react";
import { fetchNotificationTemplates } from "../../services/notificationServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";

import Pagination from "../../components/UI/Pagination/Pagination";
import NotificationTemplateForm from "./NotificationTemplateForm";
import NotificationTemplateAudit from "./NotificationTemplateAudit";
import NotificationBroadcastForm from "./NotificationBroadcastForm";
import { canBroadcastTemplate } from "./notificationRules.mjs";
import commonStyles from "../../styles/manageLayout.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import PermissionGuard from "../../components/RBAC/PermissionGuard";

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
  const { canAccess } = usePermission();
  const { sessionKey } = useAuth();
  const canManageTemplates = canAccess("notifications.manage_templates");
  const canExportTemplates = canManageTemplates && canAccess("notifications.template_export");
  const canSend = canAccess("notifications.send");
  const queryClient = useQueryClient();
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [broadcast, setBroadcast] = useState(null);
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [editBusy, setEditBusy] = useState(false);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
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

  const [visibleKeys, setVisibleKeys] = useState(["code", "title", "type", "category", "isActive"]);

  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // --- Fetch Data ---
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["notificationTemplates", sessionKey],

    queryFn: () => collectPages(fetchNotificationTemplates),

    enabled: canManageTemplates,
  });

  const templates = useMemo(() => {
    if (!data) return [];

    const findArray = (obj) => {
      if (!obj || typeof obj !== "object") return null;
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

    return sortRows(
      list.filter((row) =>
        matchesSearch(row, appliedSearch, ["code", "title", "type", "category", "message"]),
      ),
      sortConfig,
    );
  }, [data, appliedSearch, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(templates.length / 17));
  const totalItems = templates.length;
  const pageToShow = Math.min(currentPage, totalPages);
  const pageRows = templates.slice((pageToShow - 1) * 17, pageToShow * 17);

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS)
      .filter((key) => visibleKeys.includes(key))
      .forEach((key) => {
        const config = { ...MASTER_COLUMN_CONFIGS[key] };
        if (!config.key) return;

        if (key === "code") {
          config.render = (row) => (
            <span
              className={`${locationStyles.locationNameLink} ${local.code}`}
              onClick={() => {
                if (!canManageTemplates) return;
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
            <span
              style={{
                padding: "4px 8px",
                borderRadius: "4px",
                fontSize: "12px",
                fontWeight: "600",
                background: row.preferenceMode === "REQUIRED" ? "#fef3c7" : "#e0f2fe",
                color: row.preferenceMode === "REQUIRED" ? "#92400e" : "#0369a1",
              }}
            >
              {row.preferenceMode || "Unknown"}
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
        <div className={`${commonStyles.actionBtns} ${local.actions}`}>
          <button
            className={commonStyles.editBtn}
            onClick={() => {
              if (!canManageTemplates) return;
              setSelectedTemplate(row);
              setIsModalOpen(true);
            }}
            title="Edit"
          >
            <Pencil size={16} />
          </button>

          {canSend && canBroadcastTemplate(row) && (
            <button
              className={commonStyles.editBtn}
              type="button"
              title="Use template for announcement"
              aria-label={`Use ${row.code} for announcement`}
              onClick={() => setBroadcast({ template: row })}
            >
              <Send size={15} />
            </button>
          )}
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, canManageTemplates, canSend]);

  const selection = useListingSelection(
    pageRows,

    JSON.stringify([pageToShow, appliedSearch, sortConfig]),

    isLoading || isFetching || isError || !canExportTemplates,
  );

  const exportColumns = Object.keys(MASTER_COLUMN_CONFIGS).filter((key) =>
    visibleKeys.includes(key),
  );

  const handleExport = () => {
    if (!canExportTemplates || selection.disabled || !exportColumns.length) {
      return;
    }

    const dataToExport = selection.exportRows.map((row) => ({
      code: row.code,

      title: row.title,

      type: row.type,

      category: row.category,

      preferenceMode: row.preferenceMode || "Unknown",

      isActive: row.isActive ? "Active" : "Inactive",

      createdAt: row.createdAt,
    }));

    return exportToCSV(
      dataToExport,

      "Notification_Templates_Report",

      exportColumns,
    );
  };

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Notification Templates</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search notification templates"
            className={listing.search}
          />

          {canSend && (
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              onClick={() => setBroadcast({})}
            >
              <Send size={14} /> Send notification
            </button>
          )}
          <button
            disabled={!canManageTemplates}
            className={commonStyles.primaryBtn}
            onClick={() => {
              if (!canManageTemplates) return;
              setSelectedTemplate(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={14} /> Create Template
          </button>

          <PermissionGuard
            capabilities={["notifications.manage_templates", "notifications.template_export"]}
            match="ALL"
          >
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              disabled={selection.disabled || !exportColumns.length}
              title={!exportColumns.length ? "Select at least one export column" : selection.title}
              onClick={handleExport}
            >
              <Download size={14} />

              {selection.label}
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
        </div>
      </div>

      <NotificationTemplateAudit
        canManage={canManageTemplates}
        onEditCode={(code) => {
          const match = Array.isArray(data) && data.find((row) => row.code === code);
          if (!match) {
            toast.error("Template not found in the current list. Refresh the list and audit.");
            refetch();
            return;
          }
          setSelectedTemplate(match);
          setIsModalOpen(true);
        }}
      />
      <div className={`${commonStyles.card} ${listing.card} ${local.card}`}>
        {isError && (
          <div className={listing.errorState}>
            Unable to load records.{" "}
            <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>
              Retry
            </button>
          </div>
        )}
        <div
          className={`${listing.tableScroll} ${canExportTemplates ? listing.selectionTable + " " + local.selection : ""} ${local.table}`}
        >
          <Table
            loading={isLoading}
            columns={canExportTemplates ? [selection.column, ...dynamicColumns] : dynamicColumns}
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
        <div className={listing.paginationShell}>
          <Pagination
            currentPage={pageToShow}
            totalPages={totalPages}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            itemName="Templates"
          />
        </div>
      </div>

      <Modal
        isOpen={isModalOpen && canManageTemplates}
        onClose={() => {
          if (editBusy) return;
          setIsModalOpen(false);
          setSelectedTemplate(null);
        }}
        title={selectedTemplate ? "Update Template" : "Create Template"}
      >
        <NotificationTemplateForm
          templateId={
            selectedTemplate?._id?.$oid || selectedTemplate?._id || selectedTemplate?.id || null
          }
          onClose={() => {
            setIsModalOpen(false);
            setSelectedTemplate(null);
          }}
          onBusyChange={setEditBusy}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["notificationTemplates"] });
            queryClient.invalidateQueries({ queryKey: ["notificationTemplateAudit"] });
          }}
        />
      </Modal>
      <Modal
        isOpen={!!broadcast && canSend}
        title="Send notification"
        onClose={() => {
          if (!broadcastBusy) setBroadcast(null);
        }}
      >
        <NotificationBroadcastForm
          template={broadcast?.template}
          onClose={() => setBroadcast(null)}
          onBusyChange={setBroadcastBusy}
        />
      </Modal>
    </div>
  );
};

export default ManageNotificationTemplates;

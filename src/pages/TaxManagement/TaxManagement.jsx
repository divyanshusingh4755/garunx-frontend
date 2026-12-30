import PermissionGuard from "../../components/RBAC/PermissionGuard";
import detailUI from "../../styles/adminDetail.module.css";
import listing from "../../styles/listing.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import { collectPages } from "../listingBatch.mjs";
import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Pencil,
  Search,
  Download,
  Settings2,
  X,
  Trash2,
  UserCheck,
  ArrowLeft,
  Check,
} from "lucide-react";
import { fetchTaxPage, toggleTaxStatus, updateTax } from "../../services/taxServices";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import TaxForm from "./TaxForm";
import commonStyles from "../../styles/manageLayout.module.css";
import usersStyles from "../Users/users.module.css";
import detailStyles from "../Location/City/addCity.module.css";
import { toast } from "react-hot-toast";
import Pagination from "../../components/UI/Pagination/Pagination";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Tax Name", key: "name", sortable: true },
  code: { header: "Code", key: "code", sortable: true },
  treatment: { header: "Treatment", key: "treatment", sortable: true },
  totalRate: { header: "Rate (%)", key: "totalRate", sortable: true },
  description: { header: "Description", key: "description", sortable: false },
  isActive: { header: "Status", key: "isActive", sortable: false },
};

const TaxManagement = () => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTax, setSelectedTax] = useState(null);
  const [showColManager, setShowColManager] = useState(false);

  // Search & Filter
  const [view, setView] = useState("list");
  const [activeStatus, setActiveStatus] = useState("All");
  const [sortConfig, setSortConfig] = useState({ key: "name", direction: "asc" });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 17;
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

  // Inline edit states for Detail view
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "code",
    "treatment",
    "totalRate",
    "description",
    "isActive",
  ]);

  const {
    data: taxesData,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["taxes", "listing"],
    queryFn: () => collectPages(fetchTaxPage),
  });

  const toggleMutation = useMutation({
    mutationFn: toggleTaxStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["taxes"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateTax(selectedTax._id, payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["taxes"] });
      setSelectedTax(data?.data || data || selectedTax);
      setEditingField(null);
    },
  });

  const taxes = useMemo(() => {
    let list = Array.isArray(taxesData) ? taxesData : taxesData?.data || [];

    if (activeStatus === "Active") {
      list = list.filter((tax) => tax.isActive !== false);
    } else if (activeStatus === "Inactive") {
      list = list.filter((tax) => tax.isActive === false);
    }

    if (appliedSearch) {
      const searchLower = appliedSearch.toLowerCase();
      list = list.filter(
        (tax) =>
          tax.name?.toLowerCase().includes(searchLower) ||
          tax.code?.toLowerCase().includes(searchLower) ||
          tax.treatment?.toLowerCase().includes(searchLower),
      );
    }

    return [...list].sort((a, b) => {
      const key = sortConfig.key;
      const valA = a[key] !== undefined ? a[key] : "";
      const valB = b[key] !== undefined ? b[key] : "";
      if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
      if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }, [taxesData, appliedSearch, sortConfig, activeStatus]);

  const totalPages = Math.max(1, Math.ceil(taxes.length / itemsPerPage));
  const pageToShow = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (pageToShow - 1) * itemsPerPage;
    return taxes.slice(startIndex, startIndex + itemsPerPage);
  }, [taxes, pageToShow]);

  const handleEdit = (tax) => {
    setSelectedTax(tax);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedTax(null);
    setEditingField(null);
  };

  const handleCreate = () => {
    setSelectedTax(null);
    setIsModalOpen(true);
  };

  const handleInlineUpdate = (key) => {
    const valueToUse = key === "totalRate" ? (editValue === "" ? 0 : Number(editValue)) : editValue;

    if (key !== "description" && String(editValue).trim() === "") {
      return toast.error("Value cannot be empty");
    }

    const payload = {
      ...selectedTax,
      [key]: valueToUse,
    };

    // Clean up restricted fields that the backend might reject
    delete payload._id;
    delete payload.__v;
    delete payload.id;
    delete payload.createdAt;
    delete payload.updatedAt;
    delete payload.version;
    delete payload.isActive; // isActive is handled by toggleMutation

    updateMutation.mutate(payload);
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS)
      .filter((key) => visibleKeys.includes(key))
      .forEach((key) => {
        const config = { ...MASTER_COLUMN_CONFIGS[key] };
        if (!config.key) return;

        if (key === "name") {
          config.render = (row) => (
            <span className={detailStyles.locationNameLink} onClick={() => handleEdit(row)}>
              {row.name}
            </span>
          );
        } else if (key === "isActive") {
          config.render = (row) => (
            <span
              className={
                row.isActive !== false ? usersStyles.statusActive : usersStyles.statusInactive
              }
            >
              {row.isActive !== false ? "Active" : "Inactive"}
            </span>
          );
        } else if (key === "totalRate") {
          config.render = (row) => `${row.totalRate}%`;
        } else if (key === "description") {
          config.render = (row) => (
            <span
              title={row.description}
              style={{
                display: "inline-block",
                maxWidth: "250px",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                verticalAlign: "middle",
              }}
            >
              {row.description || "—"}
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
          <PermissionGuard capability="tax_profile.status">
            <button
              className={commonStyles.deleteBtn}
              title={row.isActive !== false ? "Deactivate" : "Activate"}
              onClick={() => {
                const currentStatus = row.isActive !== false;
                if (
                  window.confirm(
                    `Are you sure you want to ${currentStatus ? "deactivate" : "activate"} this tax profile?`,
                  )
                ) {
                  toggleMutation.mutate({ id: row._id, isActive: !currentStatus });
                }
              }}
              disabled={toggleMutation.isPending}
            >
              {row.isActive !== false ? (
                <Trash2 size={16} />
              ) : (
                <UserCheck size={16} color="#1089CB" />
              )}
            </button>
          </PermissionGuard>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, toggleMutation]);

  const selection = useListingSelection(
    paginatedData,
    JSON.stringify([pageToShow, activeStatus, appliedSearch, sortConfig]),
    isLoading || isError || isFetching,
  );
  const handleExport = () => selection.runExport("/tax/export", "taxProfileIds", "Taxes_Report");

  if (view === "detail" && selectedTax) {
    return (
      <div className={detailUI.container}>
        <div className={detailUI.tableHeaderSection}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={detailUI.tableTitle}>Tax Details</h2>
          </div>
        </div>

        <div className={detailUI.tabNav}>
          <span className={detailUI.activeTab}>Details Overview</span>
        </div>

        <div className={detailUI.detailViewContainer}>
          {[
            { label: "Tax Name", key: "name", value: selectedTax.name },
            { label: "Tax Code", key: "code", value: selectedTax.code },
            { label: "Treatment", key: "treatment", value: selectedTax.treatment },
            { label: "Total Rate (%)", key: "totalRate", value: selectedTax.totalRate },
            { label: "Description", key: "description", value: selectedTax.description },
          ].map((field) => (
            <div
              key={field.key}
              className={detailUI.detailRow}
              style={field.key === "description" ? { gridColumn: "1 / -1" } : {}}
            >
              <div className={detailUI.inlineRowWrapper}>
                <label className={detailUI.fieldLabel}>{field.label}</label>
                <div
                  className={detailUI.fieldValueWrapper}
                  style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1 }}
                >
                  {editingField === field.key ? (
                    <div
                      className={detailUI.editInputGroup}
                      style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%" }}
                    >
                      {field.key === "treatment" ? (
                        <select
                          className={detailUI.inlineSelect}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                          style={{
                            padding: "8px",
                            border: "1px solid #e0e5f2",
                            borderRadius: "8px",
                            outline: "none",
                            fontSize: "14px",
                            color: "#2b3674",
                            backgroundColor: "#fff",
                          }}
                        >
                          <option value="TAXABLE">TAXABLE</option>
                          <option value="EXEMPT">EXEMPT</option>
                          <option value="NIL_RATED">NIL RATED</option>
                          <option value="NON_GST">NON GST</option>
                        </select>
                      ) : field.key === "description" ? (
                        <textarea
                          className={detailUI.inlineInput}
                          style={{
                            height: "80px",
                            resize: "none",
                            width: "100%",
                            maxWidth: "400px",
                            padding: "8px",
                            border: "1px solid #e0e5f2",
                            borderRadius: "8px",
                            outline: "none",
                          }}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        />
                      ) : (
                        <input
                          className={detailUI.inlineInput}
                          type={field.key === "totalRate" ? "number" : "text"}
                          value={editValue}
                          onChange={(e) => {
                            let val = e.target.value;
                            if (field.key === "code") {
                              val = val.toUpperCase().replace(/\s+/g, "_");
                            }
                            setEditValue(val);
                          }}
                          autoFocus
                          style={{
                            padding: "8px",
                            border: "1px solid #e0e5f2",
                            borderRadius: "8px",
                            outline: "none",
                            fontSize: "14px",
                            color: "#2b3674",
                          }}
                        />
                      )}
                      <PermissionGuard capability="tax_profile.update">
                        <Check
                          size={16}
                          className={detailUI.saveIcon}
                          style={{ color: "#05cd99", cursor: "pointer" }}
                          onClick={() => handleInlineUpdate(field.key)}
                        />
                      </PermissionGuard>
                      <X
                        size={16}
                        className={detailUI.cancelIcon}
                        style={{ color: "#ee5d50", cursor: "pointer" }}
                        onClick={() => setEditingField(null)}
                      />
                    </div>
                  ) : (
                    <>
                      <span
                        className={detailUI.fieldValue}
                        style={{ fontSize: "14px", color: "#2b3674" }}
                      >
                        {field.key === "totalRate" ? `${field.value}%` : (field.value ?? "—")}
                      </span>
                      <PermissionGuard capability="tax_profile.update">
                        <Pencil
                          size={16}
                          className={detailUI.editIcon}
                          style={{ color: "#a3aed0", cursor: "pointer", marginLeft: "auto" }}
                          onClick={() => {
                            setEditingField(field.key);
                            setEditValue(field.value ?? "");
                          }}
                        />
                      </PermissionGuard>
                    </>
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
      {isLoading && <Loader fullPage={true} text="Loading taxes..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Tax Management</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search taxes"
            className={listing.search}
          />

          <PermissionGuard capabilities={["tax_profile.read", "tax_profile.export"]} match="ALL">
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

          <PermissionGuard capability="tax_profile.create">
            <button className={commonStyles.primaryBtn} onClick={handleCreate}>
              <Plus size={16} /> Add Tax Profile
            </button>
          </PermissionGuard>
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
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
            columns={[selection.column, ...dynamicColumns]}
            data={isError ? [] : paginatedData}
            loading={isLoading}
            onSort={(key) => {
              setCurrentPage(1);
              setSortConfig((prev) => ({
                key,
                direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
              }));
            }}
            sortConfig={sortConfig}
          />
        </div>
        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={taxes.length}
              onPageChange={setCurrentPage}
              itemName="taxes"
            />
          </div>
        )}
      </div>

      <PermissionGuard capability={selectedTax ? "tax_profile.update" : "tax_profile.create"}>
        <Modal
          isOpen={isModalOpen}
          title={selectedTax ? "Edit Tax Profile" : "Add Tax Profile"}
          compact={!selectedTax}
          onClose={() => setIsModalOpen(false)}
        >
          <TaxForm editData={selectedTax} onClose={() => setIsModalOpen(false)} />
        </Modal>
      </PermissionGuard>
    </div>
  );
};

export default TaxManagement;

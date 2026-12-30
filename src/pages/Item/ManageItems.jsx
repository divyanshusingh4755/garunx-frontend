import PermissionGuard from "../../components/RBAC/PermissionGuard";
import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Package,
  Loader2,
  Download,
  Filter,
  Layers,
  Settings2,
  X,
  Check,
  ArrowLeft,
  UserCheck,
} from "lucide-react";
import { fetchAdminItems, updateItem, toggleItemStatus } from "../../services/itemServices";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import ItemForm from "./ItemForm";
import Pagination from "../../components/UI/Pagination/Pagination";
import locationStyles from "../../styles/catalogDetail.module.css";
import usersStyles from "../Users/users.module.css";
import listing from "../../styles/listing.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const ManageItems = () => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const {
    search: quickSearch,
    debouncedSearch: appliedSearch,
    setSearch: setQuickSearch,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: () => {
      setCurrentPage(1);
    },
  });
  const [view, setView] = useState("list"); // "list" or "detail"
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // UI States
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState(["name", "price", "isActive"]);
  const [tempFilters, setTempFilters] = useState({ status: "" });
  const [activeStatus, setActiveStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 17;

  // Debounce search

  const {
    data: itemsRes,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["componentItems", currentPage, appliedSearch, activeStatus],
    queryFn: () =>
      fetchAdminItems({
        page: currentPage,
        limit: itemsPerPage,
        searchTerm: appliedSearch || undefined,
        isActive: activeStatus === "All" ? undefined : activeStatus === "Active",
      }),
  });

  const itemsList = Array.isArray(itemsRes)
    ? itemsRes
    : Array.isArray(itemsRes?.data)
      ? itemsRes.data
      : [];

  const updateMutation = useMutation({
    mutationFn: (payload) => {
      const id = selectedItem?._id?.$oid || selectedItem?._id;
      return updateItem(id, payload);
    },
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({ queryKey: ["componentItems"] });
      const newDoc = updatedData?.data || updatedData;
      setSelectedItem(newDoc);
      setEditingField(null);
    },
    onError: (error) => toast.error(error.response?.data?.message || "Unable to save changes"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleItemStatus(id, currentStatus),
    onSuccess: (result) => {
      if (result?.requiresConfirmation) {
        toast.error("This item has dependencies; status was not changed.");
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["componentItems"] });
      toast.success("Status updated successfully");
    },
    onError: () => toast.error("Unable to update status"),
  });

  const totalPages = Math.max(1, itemsRes?.totalPages ?? 1);
  const pageToShow = Math.min(currentPage, totalPages);
  const paginatedData = itemsList;
  const handleApplyFilters = () => {
    setActiveStatus(tempFilters.status || "All");
    submitSearch(quickSearch);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    setTempFilters({ status: "" });
    setActiveStatus("All");
    clearSearch();
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleInlineSave = (key) => {
    if (!selectedItem || updateMutation.isPending) return;
    if (key === "name" && !String(editValue).trim()) return toast.error("Item name is required");
    if (
      key === "price" &&
      (String(editValue).trim() === "" ||
        !Number.isFinite(Number(editValue)) ||
        Number(editValue) < 0)
    )
      return toast.error("Enter a valid price");
    updateMutation.mutate({
      [key]: key === "price" ? Number(editValue) : editValue,
    });
  };

  const selection = useListingSelection(
    paginatedData,
    JSON.stringify([currentPage, appliedSearch, activeStatus]),
    isFetching || isError || statusMutation.isPending,
  );
  const handleExport = () =>
    selection.runExport("/component-item/export", "componentItemIds", "Component_Items_Report");

  const allColumns = [
    {
      header: "ITEM NAME",
      key: "name",
      render: (row) => (
        <span
          style={{ fontWeight: "400", color: "#1b2559", cursor: "pointer" }}
          onClick={() => {
            setSelectedItem(row);
            setView("detail");
          }}
        >
          {row.name}
        </span>
      ),
    },
    {
      header: "PRICE",
      key: "price",
      render: (row) => (
        <span className={commonStyles.cellText}>₹{row.price?.toLocaleString()}</span>
      ),
    },
    {
      header: "STATUS",
      key: "isActive",
      render: (row) => (
        <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
          {row.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
  ];

  const columns = [
    ...allColumns.filter((c) => visibleKeys.includes(c.key)),
    {
      header: "ACTIONS",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button
            className={commonStyles.editBtn}
            onClick={() => {
              setSelectedItem(row);
              setView("detail");
            }}
          >
            <Pencil size={16} />
          </button>
          <PermissionGuard capability="component_item.status">
            <button
              className={commonStyles.deleteBtn}
              disabled={statusMutation.isPending}
              onClick={() => {
                const id = row._id?.$oid || row._id;
                if (
                  window.confirm(
                    `Are you sure you want to ${row.isActive !== false ? "deactivate" : "activate"} this item?`,
                  )
                ) {
                  statusMutation.mutate({ id, currentStatus: row.isActive !== false });
                }
              }}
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
    },
  ];

  if (view === "detail" && selectedItem) {
    return (
      <div className={locationStyles.container}>
        <div className={locationStyles.tableCard}>
          <div className={locationStyles.detailHeader}>
            <button
              onClick={() => {
                setEditingField(null);
                setView("list");
              }}
              className={commonStyles.backBtn}
            >
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={locationStyles.tableTitle}>Item Detail</h2>
          </div>

          <div className={locationStyles.tabNav}>
            <span className={locationStyles.activeTab}>Details</span>
          </div>

          <div className={locationStyles.detailsContentWrapper}>
            <div className={locationStyles.detailsGridContainer}>
              {[
                { label: "Item Name", key: "name", value: selectedItem.name },
                { label: "Price (₹)", key: "price", value: selectedItem.price, type: "number" },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
                          <input
                            className={locationStyles.inlineInput}
                            type={field.type || "text"}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            autoFocus
                            onKeyDown={(e) => e.key === "Enter" && handleInlineSave(field.key)}
                          />
                          <PermissionGuard capability="component_item.update">
                            <button
                              type="button"
                              aria-label="Save field"
                              className={locationStyles.saveIcon}
                              disabled={updateMutation.isPending}
                              onClick={() => handleInlineSave(field.key)}
                            >
                              <Check size={16} />
                            </button>
                          </PermissionGuard>
                          <button
                            type="button"
                            aria-label="Cancel field"
                            className={locationStyles.cancelIcon}
                            disabled={updateMutation.isPending}
                            onClick={() => setEditingField(null)}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon}>
                          <span className={locationStyles.fieldValue}>
                            {field.key === "price"
                              ? `₹${field.value?.toLocaleString()}`
                              : field.value || "---"}
                          </span>
                          <PermissionGuard capability="component_item.update">
                            <button
                              type="button"
                              aria-label="Edit field"
                              className={locationStyles.editIconSmall}
                              disabled={updateMutation.isPending}
                              onClick={() => {
                                setEditingField(field.key);
                                setEditValue(selectedItem[field.key]);
                              }}
                            >
                              <Pencil size={14} />
                            </button>
                          </PermissionGuard>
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
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Component Items</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search items"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                setTempFilters({ status: activeStatus === "All" ? "" : activeStatus });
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
                      onClick={() => setShowFilters(false)}
                      className={commonStyles.cursorPointer}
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
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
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

          <PermissionGuard
            capabilities={["component_item.read", "component_item.export"]}
            match="ALL"
          >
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
                      size={14}
                      onClick={() => setShowColManager(false)}
                      className={commonStyles.cursorPointer}
                    />
                  </div>
                  <div className={commonStyles.optionsList}>
                    {allColumns.map((col) => (
                      <label key={col.key} className={commonStyles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(col.key)}
                          onChange={() =>
                            setVisibleKeys((prev) =>
                              prev.includes(col.key)
                                ? prev.filter((k) => k !== col.key)
                                : [...prev, col.key],
                            )
                          }
                        />
                        {col.header}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <PermissionGuard capability="component_item.create">
            <button
              className={commonStyles.primaryBtn}
              onClick={() => {
                setSelectedItem(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={16} /> Add Item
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
              setTempFilters({ status: s === "All" ? "" : s });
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
        <div className={listing.tableScroll}>
          <Table
            columns={[selection.column, ...columns]}
            loading={isLoading}
            data={paginatedData}
          />
        </div>
        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={itemsRes?.total ?? 0}
              onPageChange={setCurrentPage}
              itemName="items"
            />
          </div>
        )}
      </div>

      <PermissionGuard
        capability={selectedItem ? "component_item.update" : "component_item.create"}
      >
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={selectedItem ? "Edit Component Item" : "Add New Component Item"}
        >
          <ItemForm
            key={selectedItem?._id?.$oid || selectedItem?._id || "new"}
            initialData={selectedItem}
            onClose={() => {
              setIsModalOpen(false);
              setSelectedItem(null);
              refetch();
            }}
          />
        </Modal>
      </PermissionGuard>
    </div>
  );
};

export default ManageItems;

import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2, Pencil, Package, Loader2, Download, Filter, Layers, Settings2, X, Check, ArrowLeft, UserCheck } from "lucide-react";
import { fetchItems, deleteItem, updateItem, toggleItemStatus } from "../../services/itemServices";
import { exportDataAPI, extractExportId } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import ItemForm from "./ItemForm";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "../Product/manageProduct.module.css";
import locationStyles from "../Location/locationList.module.css";
import usersStyles from "../Users/users.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";

const ManageItems = () => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [quickSearch, setQuickSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [view, setView] = useState("list"); // "list" or "detail"
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // UI States
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState(["name", "price", "isActive"]);
  const [tempFilters, setTempFilters] = useState({ status: "" });
  const [appliedFilters, setAppliedFilters] = useState({ status: "" });
  const [activeStatus, setActiveStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Debounce search
  

  const { data: itemsRes, isLoading } = useQuery({
    queryKey: ["componentItems"],
    queryFn: () => fetchItems(),
  });

  const itemsList = Array.isArray(itemsRes) ? itemsRes : (itemsRes?.data || []);

  const deleteMutation = useMutation({
    mutationFn: deleteItem,
    onSuccess: () => {
      queryClient.invalidateQueries(["componentItems"]);
      toast.success("Item deleted successfully");
    },
    onError: () => toast.error("Failed to delete item"),
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => {
      const id = selectedItem?._id?.$oid || selectedItem?._id;
      return updateItem(id, payload);
    },
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["componentItems"]);
      const newDoc = updatedData?.data || updatedData;
      setSelectedItem(newDoc);
      setEditingField(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleItemStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["componentItems"]);
      toast.success("Status updated successfully");
    }
  });

  const handleDelete = (id) => {
    if (window.confirm("Are you sure you want to delete this item?")) {
      deleteMutation.mutate(id);
    }
  };

  const filteredItems = useMemo(() => {
    return itemsList.filter(item => {
      const matchesSearch = item.name?.toLowerCase().includes(appliedSearch.toLowerCase());
      const matchesStatus = 
        activeStatus === "All" || 
        (activeStatus === "Active" && item.isActive !== false) || 
        (activeStatus === "Inactive" && item.isActive === false);
      return matchesSearch && matchesStatus;
    });
  }, [itemsList, appliedSearch, activeStatus]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage]);

  const handleInlineSave = (key) => {
    if (!selectedItem) return;
    updateMutation.mutate({
      [key]: key === "price" ? Number(editValue) : editValue
    });
  };

  const handleExport = () => {
    if (!filteredItems.length) return toast.error("No data to export");
    exportDataAPI("/component-item/export", { componentItemIds: filteredItems.map(extractExportId).filter(Boolean) }, "Component_Items_Report");
  };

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
      )
    },
    { 
      header: "PRICE", 
      key: "price",
      render: (row) => (
        <span className={commonStyles.cellText}>₹{row.price?.toLocaleString()}</span>
      )
    },
    { 
      header: "STATUS", 
      key: "isActive",
      render: (row) => (
        <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
          {row.isActive !== false ? "Active" : "Inactive"}
        </span>
      )
    },
  ];

  const columns = [
    ...allColumns.filter(c => visibleKeys.includes(c.key)),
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
          <button 
            className={commonStyles.deleteBtn}
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (window.confirm(`Are you sure you want to ${row.isActive !== false ? 'deactivate' : 'activate'} this item?`)) {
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
        </div>
      )
    }
  ];

  if (view === "detail" && selectedItem) {
    return (
      <div className={locationStyles.container}>
        <div className={locationStyles.tableCard}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button
              onClick={() => setView("list")}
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
            <div
              className={locationStyles.detailsGridContainer}
              style={{ padding: "0 25px", border: "none", background: "transparent", boxShadow: "none" }}
            >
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
                          <Check size={16} className={locationStyles.saveIcon} onClick={() => handleInlineSave(field.key)} />
                          <X size={16} className={locationStyles.cancelIcon} onClick={() => setEditingField(null)} />
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon}>
                          <span className={locationStyles.fieldValue}>
                            {field.key === "price" ? `₹${field.value?.toLocaleString()}` : (field.value || "---")}
                          </span>
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            onClick={() => {
                              setEditingField(field.key);
                              setEditValue(selectedItem[field.key]);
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
      {isLoading && <Loader fullPage={true} text="Fetching items..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Component Items</h1>

        <div className={commonStyles.actions}>
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={commonStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedFilters((prev) => ({ ...prev, search: quickSearch }));
                  if (typeof setTempFilters === 'function') setTempFilters((prev) => ({ ...prev, search: quickSearch }));
                  if (typeof setPage === 'function') setPage(1);
                  if (typeof setCurrentPage === 'function') setCurrentPage(1);
                }
              }}
            />
          </div>

          <div className={commonStyles.relative}>
              <button className={commonStyles.secondaryBtn} onClick={() => setShowFilters(!showFilters)}>
                <Filter size={14} /> Filter
              </button>
              {showFilters && (
                <>
                  <div className={commonStyles.invisibleOverlay} onClick={() => setShowFilters(false)} />
                  <div className={commonStyles.filterPopup}>
                    <div className={commonStyles.popupHeader}>
                      <span>Advanced Filters</span>
                      <X size={14} onClick={() => setShowFilters(false)} className={commonStyles.cursorPointer} />
                    </div>
                    <div className={commonStyles.popupBody}>
                       <div className={commonStyles.inputBox}>
                      <label>Status</label>
                      <select value={tempFilters.status} onChange={(e) => setTempFilters({ ...tempFilters, status: e.target.value })}>
                        <option value="">All Statuses</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                  <div className={commonStyles.popupFooter}>
                    <button className={commonStyles.resetBtn} onClick={handleResetFilters}>Reset</button>
                    <button className={commonStyles.applyBtn} onClick={handleApplyFilters}>Apply</button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button className={commonStyles.secondaryBtn} onClick={handleExport}>
              <Download size={14} /> Export
            </button>

            <div className={commonStyles.relative}>
              <button className={commonStyles.secondaryBtn} onClick={() => setShowColManager(!showColManager)}>
                <Settings2 size={14} /> Settings
              </button>
              {showColManager && (
                <>
                  <div className={commonStyles.invisibleOverlay} onClick={() => setShowColManager(false)} />
                  <div className={commonStyles.colDropdown}>
                    <div className={commonStyles.popupHeader}>
                      <span>Manage Columns</span>
                      <X size={14} onClick={() => setShowColManager(false)} className={commonStyles.cursorPointer} />
                    </div>
                    <div className={commonStyles.optionsList}>
                      {allColumns.map(col => (
                        <label key={col.key} className={commonStyles.colOption}>
                          <input 
                            type="checkbox" 
                            checked={visibleKeys.includes(col.key)} 
                            onChange={() =>
                              setVisibleKeys((prev) =>
                                prev.includes(col.key)
                                  ? prev.filter((k) => k !== col.key)
                                  : [...prev, col.key]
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

            <button 
              className={commonStyles.primaryBtn}
              onClick={() => { setSelectedItem(null); setIsModalOpen(true); }}
            >
              <Plus size={16} /> Add Item
            </button>
          </div>
        </div>

      <div className={commonStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => setActiveStatus(s)}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
          <Table columns={columns} data={paginatedData} className="no-scroll-table" />
        </div>
        {totalPages >= 1 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredItems.length}
            onPageChange={setCurrentPage}
            itemName="items"
          />
        )}
      </div>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={selectedItem ? "Edit Component Item" : "Add New Component Item"}
      >
        <ItemForm initialData={selectedItem} onClose={() => { setIsModalOpen(false); setSelectedItem(null); }} />
      </Modal>
    </div>
  );
};

export default ManageItems;

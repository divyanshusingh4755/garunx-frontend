import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Trash2, Pencil, Package, Loader2, Download, Filter, Layers, Settings2, X, Check, ArrowLeft, UserCheck } from "lucide-react";
import { fetchItems, deleteItem, updateItem, toggleItemStatus } from "../../services/itemServices";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import ItemForm from "./ItemForm";
import styles from "../Product/manageProduct.module.css";
import locationStyles from "../Location/locationList.module.css";
import usersStyles from "../Users/users.module.css";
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
  const [activeStatus, setActiveStatus] = useState("All");

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setAppliedSearch(quickSearch), 500);
    return () => clearTimeout(timer);
  }, [quickSearch]);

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

  const handleInlineSave = (key) => {
    if (!selectedItem) return;
    updateMutation.mutate({
      [key]: key === "price" ? Number(editValue) : editValue
    });
  };

  const handleExport = () => {
    if (!filteredItems.length) return toast.error("No data to export");
    exportToCSV(filteredItems, "Component_Items_Report", ["name", "price", "isActive"]);
  };

  const columns = [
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
        <span style={{ fontWeight: "700", color: "#1089cb" }}>₹{row.price?.toLocaleString()}</span>
      )
    },
    { 
      header: "STATUS", 
      key: "isActive",
      render: (row) => (
        <span className={row.isActive ? styles.statusActive : styles.statusInactive}>
          {row.isActive !== false ? "Active" : "Inactive"}
        </span>
      )
    },
    {
      header: "ACTIONS",
      key: "actions",
      render: (row) => (
        <div className={usersStyles.actionGroup}>
          <button 
            className={usersStyles.deleteBtn}
            onClick={() => { 
              setSelectedItem(row); 
              setView("detail");
            }}
          >
            <Pencil size={18} color="#4f46e5" />
          </button>
          <button 
            className={usersStyles.deleteBtn}
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (window.confirm(`Are you sure you want to ${row.isActive !== false ? 'deactivate' : 'activate'} this item?`)) {
                statusMutation.mutate({ id, currentStatus: row.isActive !== false });
              }
            }}
          >
            {row.isActive !== false ? (
              <Trash2 size={18} color="#ee5d50" />
            ) : (
              <UserCheck size={18} color="#1089CB" />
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
    <div className={usersStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Fetching items..." />}

      <div className={locationStyles.tableCard}>
        <div className={locationStyles.tableHeaderSection}>
          <h2 className={locationStyles.tableTitle}>Component Items</h2>

          <div className={locationStyles.rightActions}>
            <div className={locationStyles.searchContainer}>
              <input
                type="text"
                placeholder="Quick Search..."
                className={locationStyles.searchInput}
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
              />
            </div>

            <div className={locationStyles.relative}>
              <button className={locationStyles.ghostBtn} onClick={() => setShowFilters(!showFilters)}>
                <Filter size={12} /> Filter
              </button>
              {showFilters && (
                <>
                  <div className={locationStyles.invisibleOverlay} onClick={() => setShowFilters(false)} />
                  <div className={locationStyles.filterPopup}>
                    <div className={locationStyles.popupHeader}>
                      <span>Advanced Filters</span>
                      <X size={12} onClick={() => setShowFilters(false)} style={{ cursor: 'pointer' }} />
                    </div>
                    <div className={locationStyles.popupBody}>
                       <p style={{ fontSize: '12px', color: '#a3aed0' }}>Filter logic coming soon...</p>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button className={locationStyles.ghostBtn} onClick={handleExport}>
              <Download size={12} /> Export
            </button>

            <div className={locationStyles.columnManagerWrapper}>
              <button className={locationStyles.ghostBtn} onClick={() => setShowColManager(!showColManager)}>
                <Settings2 size={12} /> Settings
              </button>
              {showColManager && (
                <>
                  <div className={locationStyles.invisibleOverlay} onClick={() => setShowColManager(false)} />
                  <div className={locationStyles.colDropdown}>
                    <div className={locationStyles.dropdownHeader}>
                      <span>Manage Columns</span>
                      <X size={12} onClick={() => setShowColManager(false)} style={{ cursor: 'pointer' }} />
                    </div>
                    <div className={locationStyles.optionsList}>
                      {columns.map(col => (
                        <label key={col.key} className={locationStyles.colOption}>
                          <input type="checkbox" checked={true} readOnly />
                          {col.header}
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button 
              className={locationStyles.primaryBtn}
              onClick={() => { setSelectedItem(null); setIsModalOpen(true); }}
            >
              <Plus size={12} /> Add Item
            </button>
          </div>
        </div>

        <div className={usersStyles.tabs} style={{ padding: '0 25px', marginBottom: '15px' }}>
          {["All", "Active", "Inactive"].map((s) => (
            <button
              key={s}
              className={activeStatus === s ? usersStyles.tabActive : usersStyles.tab}
              onClick={() => setActiveStatus(s)}
            >
              {s}
            </button>
          ))}
        </div>

        <div style={{ padding: '0 25px 25px', overflow: 'hidden' }}>
          <Table columns={columns} data={filteredItems} className="no-scroll-table" />
        </div>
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

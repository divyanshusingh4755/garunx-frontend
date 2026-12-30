import PermissionGuard from "../../components/RBAC/PermissionGuard";
import listing from "../../styles/listing.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import React, { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Download,
  X,
  Settings2,
  UserCheck,
  ArrowLeft,
  Check,
} from "lucide-react";
import { fetchCoupons, updateCoupon, toggleCouponStatus } from "../../services/couponServices";
import { fetchServices } from "../../services/serviceServices";
import { fetchPackages } from "../../services/packageServices";
import usersStyles from "../Users/users.module.css";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import CouponForm from "./CouponForm";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./coupon.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Coupon Name", key: "name", sortable: true },
  couponCode: { header: "Code", key: "couponCode", sortable: true },
  discount: { header: "Discount", key: "discount", sortable: true },
  applicableOn: { header: "Applicable On", key: "applicableOn", sortable: true },
  validTill: { header: "Valid Till", key: "validTill", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageCoupon = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedCoupon, setSelectedCoupon] = useState(null);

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
  const [secondaryEditValue, setSecondaryEditValue] = useState("");
  const [tempSelections, setTempSelections] = useState([]);

  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "couponCode",
    "discount",
    "applicableOn",
    "validTill",
    "isActive",
  ]);

  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // --- Fetch Data ---
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["coupons", appliedSearch, sortConfig, activeStatusFilter, currentPage],
    queryFn: async () => {
      const requestPage = (page) =>
        fetchCoupons({
          searchTerm: appliedSearch || undefined,
          sortBy: sortConfig.key,
          sortOrder: sortConfig.direction,
          isActive:
            activeStatusFilter === "Active"
              ? true
              : activeStatusFilter === "Inactive"
                ? false
                : undefined,
          page,
          limit: 17,
        });
      const result = await requestPage(currentPage);
      const lastPage = Math.max(1, result?.totalPages ?? 1);
      return currentPage > lastPage ? requestPage(lastPage) : result;
    },
  });

  const { data: servicesData } = useQuery({
    queryKey: ["services", "active"],
    queryFn: () => fetchServices({ limit: 100 }),
  });

  const { data: packagesData } = useQuery({
    queryKey: ["packages", "active"],
    queryFn: () => fetchPackages({ limit: 100 }),
  });

  const servicesList = (
    Array.isArray(servicesData) ? servicesData : servicesData?.data || []
  ).filter((s) => s.isActive !== false);
  const packagesList = (
    Array.isArray(packagesData) ? packagesData : packagesData?.data || []
  ).filter((p) => p.isActive !== false);

  const coupons = useMemo(() => {
    const list = Array.isArray(data) ? data : data?.data || [];
    if (activeStatusFilter === "Active") {
      return list.filter((c) => c.isActive !== false);
    }
    if (activeStatusFilter === "Inactive") {
      return list.filter((c) => c.isActive === false);
    }
    return list;
  }, [data, activeStatusFilter]);

  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const pageToShow = Math.min(currentPage, totalPages);

  const updateMutation = useMutation({
    mutationFn: (payload) => updateCoupon(selectedCoupon._id?.$oid || selectedCoupon._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      const newData = updatedData.data || updatedData;
      setSelectedCoupon(newData);
      setEditingField(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleCouponStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
  });

  const handleEdit = (item) => {
    setSelectedCoupon(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedCoupon(null);
    setEditingField(null);
  };

  const handleInlineUpdate = (key) => {
    if (key === "services" || key === "packages") {
      if (editValue.length === 0) return toast.error("Selection cannot be empty");
    } else if (key !== "applicableOn") {
      // String/Number/Boolean fields
      if (editValue === undefined || editValue === null || !editValue.toString().trim()) {
        return toast.error("Value cannot be empty");
      }
    }

    if (key === "applicableOn") {
      if (editValue === "SERVICE" && tempSelections.length === 0)
        return toast.error("Please select at least one service");
      if (editValue === "PACKAGE" && tempSelections.length === 0)
        return toast.error("Please select at least one package");
    }

    if (
      key === "discount" &&
      selectedCoupon.discountType === "PERCENTAGE" &&
      Number(editValue) > 100
    ) {
      return toast.error("Percentage discount cannot be greater than 100");
    }

    const payload = {
      ...selectedCoupon,
      [key]: key === "discount" || key === "usageLimit" ? Number(editValue) : editValue,
    };

    if (key === "discountType") {
      if (!secondaryEditValue || Number(secondaryEditValue) < 0) {
        return toast.error(
          `Please provide a valid ${editValue === "PERCENTAGE" ? "percentage" : "fixed"} value`,
        );
      }
      if (editValue === "PERCENTAGE" && Number(secondaryEditValue) > 100) {
        return toast.error("Percentage discount cannot be greater than 100");
      }
      payload.discount = Number(secondaryEditValue);
    }

    if (key === "name") {
      payload.couponCode = editValue.toUpperCase().replace(/\s+/g, "");
    }

    if (key === "applicableOn") {
      if (editValue === "SERVICE") payload.services = tempSelections;
      if (editValue === "PACKAGE") payload.packages = tempSelections;
    }

    if (payload.applicableOn !== "SERVICE") {
      delete payload.services;
    }

    if (payload.applicableOn !== "PACKAGE") {
      delete payload.packages;
    }

    if (payload.discountType === "FIXED") {
      delete payload.maxDiscountAmount;
    }

    if (Array.isArray(payload.services)) {
      payload.services = payload.services.map((s) =>
        typeof s === "object" && s !== null ? s._id || s.id || s : s,
      );
    }
    if (Array.isArray(payload.packages)) {
      payload.packages = payload.packages.map((p) =>
        typeof p === "object" && p !== null ? p._id || p.id || p : p,
      );
    }

    // Clean up restricted fields
    delete payload.version;
    delete payload.usedCount;
    delete payload.isActive;
    delete payload.createdAt;
    delete payload.updatedAt;
    delete payload._id;
    delete payload.__v;
    delete payload.id;

    updateMutation.mutate(payload);
  };

  const handleCheckboxToggle = (value) => {
    setEditValue((prev) => {
      const currentSelections = Array.isArray(prev) ? prev : [];
      if (currentSelections.includes(value)) {
        return currentSelections.filter((v) => v !== value);
      } else {
        return [...currentSelections, value];
      }
    });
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
            <span className={commonStyles.clickableName} onClick={() => handleEdit(row)}>
              {row.name}
            </span>
          );
        } else if (key === "discount") {
          config.render = (row) => (
            <span>
              {row.discountType === "PERCENTAGE" ? `${row.discount}%` : `₹${row.discount}`}
            </span>
          );
        } else if (key === "applicableOn") {
          config.render = (row) => {
            let label = row.applicableOn || "ALL";
            if (label === "SERVICE") label = "Service";
            else if (label === "PACKAGE") label = "Package";
            else if (label === "ALL") label = "All";

            return (
              <span
                style={{
                  padding: "4px 8px",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: "600",
                  background:
                    label === "Service" ? "#e0f2fe" : label === "Package" ? "#fef3c7" : "#f3f4f6",
                  color:
                    label === "Service" ? "#0369a1" : label === "Package" ? "#92400e" : "#4b5563",
                }}
              >
                {label}
              </span>
            );
          };
        } else if (key === "isActive") {
          config.render = (row) => (
            <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
              {row.isActive ? "Active" : "Inactive"}
            </span>
          );
        } else if (key === "validTill" || key === "createdAt") {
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
          <PermissionGuard capability="coupon.status">
            <button
              className={commonStyles.deleteBtn}
              title={row.isActive ? "Deactivate" : "Activate"}
              onClick={() => {
                const id = row._id?.$oid || row._id;
                if (
                  window.confirm(
                    `Are you sure you want to ${row.isActive ? "deactivate" : "activate"} this coupon?`,
                  )
                ) {
                  statusMutation.mutate({ id, currentStatus: row.isActive });
                }
              }}
            >
              {row.isActive ? <Trash2 size={16} /> : <UserCheck size={16} color="#1089CB" />}
            </button>
          </PermissionGuard>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, statusMutation]);

  const selection = useListingSelection(
    coupons,
    JSON.stringify([pageToShow, activeStatusFilter, appliedSearch, sortConfig]),
    isLoading || isError || isFetching,
  );
  const handleExport = () => selection.runExport("/coupon/export", "couponIds", "Coupons_Report");

  if (view === "detail" && selectedCoupon) {
    return (
      <div className={locationStyles.container}>
        <div className={locationStyles.tableCard}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={locationStyles.tableTitle}>Coupon Detail</h2>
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
              }}
            >
              {/* Basic Fields */}
              {[
                { label: "Coupon Name", key: "name", value: selectedCoupon.name },
                { label: "Coupon Code", key: "couponCode", value: selectedCoupon.couponCode },
                { label: "Discount", key: "discount", value: selectedCoupon.discount },
                { label: "Usage Limit", key: "usageLimit", value: selectedCoupon.usageLimit },
                {
                  label: "Valid From",
                  key: "validFrom",
                  value: selectedCoupon.validFrom
                    ? new Date(selectedCoupon.validFrom).toLocaleDateString("en-GB")
                    : "N/A",
                },
                {
                  label: "Valid Till",
                  key: "validTill",
                  value: selectedCoupon.validTill
                    ? new Date(selectedCoupon.validTill).toLocaleDateString("en-GB")
                    : "N/A",
                },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
                          <input
                            className={locationStyles.inlineInput}
                            type={
                              field.key === "discount" || field.key === "usageLimit"
                                ? "number"
                                : field.key === "validFrom" || field.key === "validTill"
                                  ? "date"
                                  : "text"
                            }
                            value={editValue}
                            onChange={(e) => {
                              if (
                                field.key === "discount" &&
                                selectedCoupon.discountType === "PERCENTAGE" &&
                                Number(e.target.value) > 100
                              )
                                return;
                              setEditValue(e.target.value);
                            }}
                            autoFocus
                            onKeyDown={(e) => e.key === "Enter" && handleInlineUpdate(field.key)}
                          />
                          <PermissionGuard capability="coupon.update">
                            <Check
                              size={16}
                              className={locationStyles.saveIcon}
                              onClick={() => handleInlineUpdate(field.key)}
                            />
                          </PermissionGuard>
                          <X
                            size={16}
                            className={locationStyles.cancelIcon}
                            onClick={() => {
                              setEditingField(null);
                              setSecondaryEditValue("");
                            }}
                          />
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon}>
                          <span className={locationStyles.fieldValue}>{field.value || "---"}</span>
                          {field.key !== "couponCode" && (
                            <PermissionGuard capability="coupon.update">
                              <Pencil
                                size={14}
                                className={locationStyles.editIconSmall}
                                onClick={() => {
                                  setEditingField(field.key);
                                  if (field.key === "validFrom" || field.key === "validTill") {
                                    setEditValue(
                                      selectedCoupon[field.key]
                                        ? new Date(selectedCoupon[field.key])
                                            .toISOString()
                                            .split("T")[0]
                                        : "",
                                    );
                                  } else {
                                    setEditValue(selectedCoupon[field.key]);
                                  }
                                }}
                              />
                            </PermissionGuard>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {/* Special Fields (Lists & Readonly) */}

              <div className={locationStyles.detailRow}>
                <div className={locationStyles.inlineRowWrapper}>
                  <label className={locationStyles.fieldLabel}>Applicable On</label>
                  <div className={locationStyles.fieldValueWrapper}>
                    {editingField === "applicableOn" ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                          width: "100%",
                        }}
                      >
                        <div className={locationStyles.editInputGroup}>
                          <select
                            className={locationStyles.inlineInput}
                            value={editValue}
                            onChange={(e) => {
                              setEditValue(e.target.value);
                              setTempSelections([]); // Reset selections on type change
                            }}
                            autoFocus
                          >
                            <option value="SERVICE">Service</option>
                            <option value="PACKAGE">Package</option>
                          </select>
                          <PermissionGuard capability="coupon.update">
                            <Check
                              size={16}
                              className={locationStyles.saveIcon}
                              onClick={() => handleInlineUpdate("applicableOn")}
                            />
                          </PermissionGuard>
                          <X
                            size={16}
                            className={locationStyles.cancelIcon}
                            onClick={() => {
                              setEditingField(null);
                              setTempSelections([]);
                            }}
                          />
                        </div>

                        {editValue === "SERVICE" && (
                          <div
                            style={{
                              maxHeight: "150px",
                              overflowY: "auto",
                              border: "1px solid #e0e5f2",
                              borderRadius: "12px",
                              padding: "10px",
                              background: "#fdfdfd",
                              display: "flex",
                              flexDirection: "column",
                              gap: "8px",
                            }}
                          >
                            {servicesList.map((s) => {
                              const id = s._id || s.id;
                              return (
                                <label
                                  key={id}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    cursor: "pointer",
                                    fontSize: "14px",
                                    color: "#1b2559",
                                    fontWeight: "normal",
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={tempSelections.includes(id)}
                                    onChange={() => {
                                      setTempSelections((prev) =>
                                        prev.includes(id)
                                          ? prev.filter((v) => v !== id)
                                          : [...prev, id],
                                      );
                                    }}
                                    style={{ width: "16px", height: "16px", margin: 0 }}
                                  />
                                  {s.name || s.title}
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {editValue === "PACKAGE" && (
                          <div
                            style={{
                              maxHeight: "150px",
                              overflowY: "auto",
                              border: "1px solid #e0e5f2",
                              borderRadius: "12px",
                              padding: "10px",
                              background: "#fdfdfd",
                              display: "flex",
                              flexDirection: "column",
                              gap: "8px",
                            }}
                          >
                            {packagesList.map((p) => {
                              const id = p._id || p.id;
                              return (
                                <label
                                  key={id}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    cursor: "pointer",
                                    fontSize: "14px",
                                    color: "#1b2559",
                                    fontWeight: "normal",
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={tempSelections.includes(id)}
                                    onChange={() => {
                                      setTempSelections((prev) =>
                                        prev.includes(id)
                                          ? prev.filter((v) => v !== id)
                                          : [...prev, id],
                                      );
                                    }}
                                    style={{ width: "16px", height: "16px", margin: 0 }}
                                  />
                                  {p.name || p.title}
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className={locationStyles.valueWithIcon}>
                        <span className={locationStyles.fieldValue}>
                          {selectedCoupon.applicableOn}
                        </span>
                        <PermissionGuard capability="coupon.update">
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            onClick={() => {
                              setEditingField("applicableOn");
                              setEditValue(selectedCoupon.applicableOn);

                              // Initialize selections if they already have some mapped
                              setTempSelections(
                                selectedCoupon.applicableOn === "SERVICE"
                                  ? (selectedCoupon.services || []).map((v) =>
                                      typeof v === "object" ? v._id || v.id || v : v,
                                    )
                                  : selectedCoupon.applicableOn === "PACKAGE"
                                    ? (selectedCoupon.packages || []).map((v) =>
                                        typeof v === "object" ? v._id || v.id || v : v,
                                      )
                                    : [],
                              );
                            }}
                          />
                        </PermissionGuard>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Array field conditionally shown and editable */}
              {(selectedCoupon.applicableOn === "SERVICE" ||
                selectedCoupon.applicableOn === "PACKAGE") && (
                <div className={locationStyles.detailRow}>
                  <div
                    className={locationStyles.inlineRowWrapper}
                    style={{ alignItems: "flex-start" }}
                  >
                    <label className={locationStyles.fieldLabel}>
                      {selectedCoupon.applicableOn === "SERVICE"
                        ? "Selected Services"
                        : "Selected Packages"}
                    </label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField ===
                      (selectedCoupon.applicableOn === "SERVICE" ? "services" : "packages") ? (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "10px",
                            width: "100%",
                          }}
                        >
                          <div
                            style={{
                              maxHeight: "150px",
                              overflowY: "auto",
                              border: "1px solid #e0e5f2",
                              borderRadius: "12px",
                              padding: "10px",
                              background: "#fdfdfd",
                              display: "flex",
                              flexDirection: "column",
                              gap: "8px",
                              width: "100%",
                            }}
                          >
                            {selectedCoupon.applicableOn === "SERVICE"
                              ? servicesList.map((s) => {
                                  const id = s._id || s.id;
                                  return (
                                    <label
                                      key={id}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        cursor: "pointer",
                                        fontSize: "14px",
                                        color: "#1b2559",
                                        fontWeight: "normal",
                                      }}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={Array.isArray(editValue) && editValue.includes(id)}
                                        onChange={() => handleCheckboxToggle(id)}
                                        style={{ width: "16px", height: "16px", margin: 0 }}
                                      />
                                      {s.name || s.title}
                                    </label>
                                  );
                                })
                              : packagesList.map((p) => {
                                  const id = p._id || p.id;
                                  return (
                                    <label
                                      key={id}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        cursor: "pointer",
                                        fontSize: "14px",
                                        color: "#1b2559",
                                        fontWeight: "normal",
                                      }}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={Array.isArray(editValue) && editValue.includes(id)}
                                        onChange={() => handleCheckboxToggle(id)}
                                        style={{ width: "16px", height: "16px", margin: 0 }}
                                      />
                                      {p.name || p.title}
                                    </label>
                                  );
                                })}
                          </div>
                          <div style={{ display: "flex", gap: "10px" }}>
                            <PermissionGuard capability="coupon.update">
                              <button
                                onClick={() =>
                                  handleInlineUpdate(
                                    selectedCoupon.applicableOn === "SERVICE"
                                      ? "services"
                                      : "packages",
                                  )
                                }
                                style={{
                                  padding: "6px 12px",
                                  background: "#0F88CA",
                                  color: "white",
                                  borderRadius: "6px",
                                  border: "none",
                                  cursor: "pointer",
                                  fontSize: "13px",
                                }}
                              >
                                Save Changes
                              </button>
                            </PermissionGuard>
                            <button
                              onClick={() => setEditingField(null)}
                              style={{
                                padding: "6px 12px",
                                background: "white",
                                color: "#ee5d50",
                                border: "1px solid #ee5d50",
                                borderRadius: "6px",
                                cursor: "pointer",
                                fontSize: "13px",
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={locationStyles.valueWithIcon}
                          style={{ flexWrap: "wrap", alignItems: "center" }}
                        >
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", flex: 1 }}>
                            {(() => {
                              const arr =
                                selectedCoupon.applicableOn === "SERVICE"
                                  ? selectedCoupon.services || []
                                  : selectedCoupon.packages || [];
                              const list =
                                selectedCoupon.applicableOn === "SERVICE"
                                  ? servicesList
                                  : packagesList;

                              if (arr.length === 0)
                                return (
                                  <span className={locationStyles.fieldValue}>
                                    No items selected
                                  </span>
                                );

                              return arr.map((v) => {
                                const actualId = typeof v === "object" ? v._id || v.id || v : v;
                                const item = list.find((x) => (x._id || x.id) === actualId);
                                const displayName = item
                                  ? item.name || item.title
                                  : typeof v === "object"
                                    ? v.name || v.title || actualId
                                    : actualId;
                                return (
                                  <span
                                    key={String(actualId)}
                                    style={{
                                      padding: "4px 8px",
                                      background: "#f4f7fe",
                                      borderRadius: "4px",
                                      fontSize: "13px",
                                      color: "#1b2559",
                                    }}
                                  >
                                    {String(displayName)}
                                  </span>
                                );
                              });
                            })()}
                          </div>
                          <PermissionGuard capability="coupon.update">
                            <Pencil
                              size={14}
                              className={locationStyles.editIconSmall}
                              onClick={() => {
                                const field =
                                  selectedCoupon.applicableOn === "SERVICE"
                                    ? "services"
                                    : "packages";
                                setEditingField(field);
                                const arr = selectedCoupon[field] || [];
                                setEditValue(
                                  arr.map((v) => (typeof v === "object" ? v._id || v.id || v : v)),
                                );
                              }}
                            />
                          </PermissionGuard>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className={locationStyles.detailRow}>
                <div className={locationStyles.inlineRowWrapper}>
                  <label className={locationStyles.fieldLabel}>Discount Type</label>
                  <div className={locationStyles.fieldValueWrapper}>
                    {editingField === "discountType" ? (
                      <div className={locationStyles.editInputGroup}>
                        <select
                          className={locationStyles.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                          style={{ width: "130px" }}
                        >
                          <option value="PERCENTAGE">Percentage</option>
                          <option value="FIXED">Fixed Amount</option>
                        </select>
                        <input
                          type="number"
                          placeholder={editValue === "PERCENTAGE" ? "New % Value" : "New ₹ Value"}
                          value={secondaryEditValue}
                          onChange={(e) => {
                            if (editValue === "PERCENTAGE" && Number(e.target.value) > 100) return;
                            setSecondaryEditValue(e.target.value);
                          }}
                          className={locationStyles.inlineInput}
                          style={{ width: "120px" }}
                        />
                        <PermissionGuard capability="coupon.update">
                          <Check
                            size={16}
                            className={locationStyles.saveIcon}
                            onClick={() => handleInlineUpdate("discountType")}
                          />
                        </PermissionGuard>
                        <X
                          size={16}
                          className={locationStyles.cancelIcon}
                          onClick={() => {
                            setEditingField(null);
                            setSecondaryEditValue("");
                          }}
                        />
                      </div>
                    ) : (
                      <div className={locationStyles.valueWithIcon}>
                        <span className={locationStyles.fieldValue}>
                          {selectedCoupon.discountType}
                        </span>
                        <PermissionGuard capability="coupon.update">
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            onClick={() => {
                              setEditingField("discountType");
                              setEditValue(selectedCoupon.discountType);
                              setSecondaryEditValue(selectedCoupon.discount);
                            }}
                          />
                        </PermissionGuard>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <PermissionGuard capability={selectedCoupon ? "coupon.update" : "coupon.create"}>
          <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Update Coupon">
            <CouponForm
              editData={selectedCoupon}
              onClose={() => setIsModalOpen(false)}
              onSuccess={() => {
                queryClient.invalidateQueries({ queryKey: ["coupons"] });
                setView("list");
              }}
            />
          </Modal>
        </PermissionGuard>
      </div>
    );
  }

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {isLoading && <Loader fullPage={true} text="Loading Coupons..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Coupons & Offers</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search banners"
            className={listing.search}
          />

          <PermissionGuard capabilities={["coupon.read", "coupon.export"]} match="ALL">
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

          <PermissionGuard capability="coupon.create">
            <button
              className={commonStyles.primaryBtn}
              onClick={() => {
                setSelectedCoupon(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={16} /> Add Coupon
            </button>
          </PermissionGuard>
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
            loading={isLoading}
            columns={[selection.column, ...dynamicColumns]}
            data={isError ? [] : coupons}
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
              totalItems={data?.total || coupons.length}
              onPageChange={setCurrentPage}
              itemName="coupons"
            />
          </div>
        )}
      </div>

      <PermissionGuard capability={selectedCoupon ? "coupon.update" : "coupon.create"}>
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedCoupon(null);
          }}
          title={selectedCoupon ? "Update Coupon" : "Add New Coupon"}
        >
          <CouponForm
            editData={selectedCoupon}
            onClose={() => {
              setIsModalOpen(false);
              setSelectedCoupon(null);
            }}
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ["coupons"] })}
          />
        </Modal>
      </PermissionGuard>
    </div>
  );
};

export default ManageCoupon;

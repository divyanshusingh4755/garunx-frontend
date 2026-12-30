import { usePermission } from "../../hooks/usePermission";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import listing from "../../styles/listing.module.css";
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
  Upload,
} from "lucide-react";
import { fetchBanners, updateBanner, toggleBannerStatus } from "../../services/bannerServices";
import { uploadLocationImage } from "../../services/locationServices";
import usersStyles from "../Users/users.module.css";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import BannerForm from "./BannerForm";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./banner.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";
import PermissionGuard from "../../components/RBAC/PermissionGuard";

const MASTER_COLUMN_CONFIGS = {
  image: { header: "Image", key: "image", sortable: false },
  name: { header: "Name", key: "name", sortable: true },
  description: { header: "Description", key: "description", sortable: true },
  buttonText: { header: "Button Text", key: "buttonText", sortable: true },
  placement: { header: "Placement", key: "placement", sortable: true },
  format: { header: "Format", key: "format" },
  displayOrder: { header: "Display Order", key: "displayOrder", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageBanner = () => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedBanner, setSelectedBanner] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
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

  const [tempFilters, setTempFilters] = useState({ placement: "", format: "" });
  const [appliedFilters, setAppliedFilters] = useState({ placement: "", format: "" });

  const handleApplyFilters = () => {
    setAppliedFilters(tempFilters);
    setShowFilters(false);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setTempFilters({ placement: "", format: "" });
    setAppliedFilters({ placement: "", format: "" });
    setShowFilters(false);
    setCurrentPage(1);
  };

  // Debounce Search Logic

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const [visibleKeys, setVisibleKeys] = useState([
    "image",
    "name",
    "placement",
    "format",
    "displayOrder",
    "isActive",
  ]);

  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // --- Fetch Data ---
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: [
      "banners",
      appliedSearch,
      sortConfig,
      activeStatusFilter,
      currentPage,
      appliedFilters,
    ],
    queryFn: () => {
      const params = {
        searchTerm: appliedSearch || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        page: currentPage,
        limit: 17,
        placement: appliedFilters.placement || undefined,
        format: appliedFilters.format || undefined,
      };
      if (activeStatusFilter === "Active") params.isActive = true;
      if (activeStatusFilter === "Inactive") params.isActive = false;
      return fetchBanners(params, true);
    },
  });

  const banners = useMemo(() => {
    const list = Array.isArray(data) ? data : data?.data || [];
    if (activeStatusFilter === "Active") {
      return list.filter((b) => b.isActive !== false);
    }
    if (activeStatusFilter === "Inactive") {
      return list.filter((b) => b.isActive === false);
    }
    return list;
  }, [data, activeStatusFilter]);

  const totalPages = Math.max(1, data?.totalPages || 1);
  useEffect(() => {
    if (!isLoading && currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages, isLoading]);

  const updateMutation = useMutation({
    mutationFn: (payload) => updateBanner(selectedBanner._id?.$oid || selectedBanner._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({ queryKey: ["banners"] });
      const newData = updatedData.data || updatedData;
      setSelectedBanner(newData);
      setEditingField(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleBannerStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["banners"] });
    },
  });

  const handleEdit = (item) => {
    setSelectedBanner(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedBanner(null);
    setEditingField(null);
  };

  const handleInlineUpdate = (key) => {
    if (!canAccess("banner.update")) return;

    if (!selectedBanner || updateMutation.isPending) {
      return;
    }

    if (!String(editValue ?? "").trim()) {
      return toast.error("Value cannot be empty");
    }

    if (key === "displayOrder") {
      const orderNum = Number(editValue);

      if (!Number.isFinite(orderNum) || orderNum < 1) {
        return toast.error("Display order must be a valid number");
      }

      const selectedId = selectedBanner._id?.$oid || selectedBanner._id;

      const isDuplicate = banners.some(
        (item) => item.displayOrder === orderNum && (item._id?.$oid || item._id) !== selectedId,
      );

      if (isDuplicate) {
        return toast.error(`Display order ${orderNum} is already assigned.`);
      }

      updateMutation.mutate({
        displayOrder: orderNum,
      });

      return;
    }

    if (key === "redirect.type") {
      updateMutation.mutate({
        redirect: {
          type: editValue,
        },
      });

      return;
    }

    const editableFields = ["name", "placement", "format", "image", "description", "buttonText"];

    if (!editableFields.includes(key)) {
      return toast.error("Invalid banner update field");
    }

    updateMutation.mutate({
      [key]: editValue,
    });
  };

  const selection = useListingSelection(
    banners,
    JSON.stringify([currentPage, appliedSearch, sortConfig, activeStatusFilter, appliedFilters]),
    isLoading || isFetching || isError,
  );
  const handleExport = () => selection.runExport("/banner/export", "bannerIds", "Banners_Report");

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
        } else if (key === "image") {
          config.render = (row) =>
            row.image ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-start",
                  margin: "4px 0",
                }}
              >
                <img
                  src={row.image}
                  alt={row.name}
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "1px solid #e0e5f2",
                  }}
                />
              </div>
            ) : (
              <span>-</span>
            );
        } else if (key === "name") {
          config.render = (row) => (
            <span className={styles.bannerNameLink} onClick={() => handleEdit(row)}>
              {row.name}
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
              if (!canAccess("banner.update")) return;
              setSelectedBanner(row);
              setIsModalOpen(true);
            }}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            hidden={!canAccess("banner.status")}
            disabled={!canAccess("banner.status")}
            title={row.isActive ? "Deactivate" : "Activate"}
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (
                window.confirm(
                  `Are you sure you want to ${row.isActive ? "deactivate" : "activate"} this banner?`,
                )
              ) {
                if (canAccess("banner.status"))
                  statusMutation.mutate({ id, currentStatus: row.isActive });
              }
            }}
          >
            {row.isActive ? <Trash2 size={16} /> : <UserCheck size={16} color="#1089CB" />}
          </button>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, statusMutation, canAccess]);

  if (view === "detail" && selectedBanner) {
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
            <button onClick={handleBackToList} className={commonStyles.backBtn}>
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={locationStyles.tableTitle}>Banner Detail</h2>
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
                { label: "Banner Name", key: "name", value: selectedBanner.name },
                { label: "Description", key: "description", value: selectedBanner.description },
                { label: "Button Text", key: "buttonText", value: selectedBanner.buttonText },
                { label: "Placement", key: "placement", value: selectedBanner.placement },
                { label: "Format", key: "format", value: selectedBanner.format },
                {
                  label: "Redirect Type",
                  key: "redirect.type",
                  value: selectedBanner.redirect?.type || "SERVICE",
                },
                { label: "Display Order", key: "displayOrder", value: selectedBanner.displayOrder },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
                          {field.key === "placement" ? (
                            <select
                              className={locationStyles.inlineInput}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            >
                              <option value="HOME_TOP">Home Top</option>
                              <option value="HOME_MIDDLE">Home Middle</option>
                              <option value="HOME_BOTTOM">Home Bottom</option>
                              <option value="CATEGORY">Category</option>
                              <option value="PRODUCT">Product</option>
                            </select>
                          ) : field.key === "format" ? (
                            <select
                              className={locationStyles.inlineInput}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            >
                              <option value="WEB">Web</option>
                              <option value="MOBILE">Mobile</option>
                            </select>
                          ) : editingField === field.key && field.key !== "redirect.type" ? (
                            <input
                              className={locationStyles.inlineInput}
                              value={editValue}
                              type={field.key === "displayOrder" ? "number" : "text"}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                              onKeyDown={(e) => e.key === "Enter" && handleInlineUpdate(field.key)}
                            />
                          ) : null}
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
                          <span className={locationStyles.fieldValue}>{field.value || "---"}</span>
                          {field.key !== "redirect.type" && (
                            <Pencil
                              size={14}
                              className={locationStyles.editIconSmall}
                              style={{ display: canAccess("banner.update") ? undefined : "none" }}
                              onClick={() => {
                                if (!canAccess("banner.update")) return;
                                setEditingField(field.key);
                                setEditValue(
                                  selectedBanner[field.key] || selectedBanner.redirect?.type || "",
                                );
                              }}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <div className={locationStyles.detailRow} style={{ gridColumn: "1 / -1" }}>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}
                >
                  <label className={locationStyles.fieldLabel} style={{ textAlign: "left" }}>
                    Image
                  </label>
                  <div
                    className={styles.imagePreviewWrapper}
                    style={{
                      display: "flex",
                      gap: "10px",
                      flexWrap: "wrap",
                      justifyContent: "flex-start",
                    }}
                  >
                    {selectedBanner.image ? (
                      <div style={{ position: "relative", display: "inline-block" }}>
                        <label
                          style={{
                            position: "relative",
                            display: "inline-block",
                            cursor: "pointer",
                            margin: 0,
                          }}
                          onMouseEnter={() => setHoveredIndex(0)}
                          onMouseLeave={() => setHoveredIndex(null)}
                        >
                          <img
                            src={selectedBanner.image}
                            alt="Banner"
                            className={styles.previewImage}
                            style={{
                              width: "200px",
                              height: "120px",
                              objectFit: "cover",
                              borderRadius: "8px",
                              opacity: isUploadingImage ? 0.5 : 1,
                            }}
                          />
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              background: "rgba(0,0,0,0.6)",
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "center",
                              borderRadius: "8px",
                              opacity: hoveredIndex === 0 ? 1 : 0,
                              transition: "opacity 0.2s",
                            }}
                          >
                            {isUploadingImage ? (
                              <span style={{ color: "white", fontSize: "12px" }}>Uploading...</span>
                            ) : (
                              <>
                                <Upload color="white" size={24} />
                                <span
                                  style={{
                                    color: "white",
                                    fontSize: "12px",
                                    marginTop: "4px",
                                    fontWeight: "500",
                                  }}
                                >
                                  Update
                                </span>
                              </>
                            )}
                          </div>
                          <input
                            disabled={!canAccess("banner.update")}
                            type="file"
                            style={{ display: "none" }}
                            accept="image/*"
                            onChange={async (e) => {
                              if (!canAccess("banner.update")) return;
                              const file = e.target.files[0];
                              if (!file) return;
                              setIsUploadingImage(true);
                              try {
                                const res = await uploadLocationImage(file);
                                const imageUrl = res.url || res.data?.url;
                                if (imageUrl) {
                                  updateMutation.mutate({ ...selectedBanner, image: imageUrl });
                                }
                              } catch {
                                toast.error("Image upload failed");
                              } finally {
                                setIsUploadingImage(false);
                                e.target.value = "";
                              }
                            }}
                          />
                        </label>
                      </div>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", height: "120px" }}>
                        <label
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "8px 16px",
                            background: "#f4f7fe",
                            color: "#0F88CA",
                            border: "1px solid #0F88CA",
                            borderRadius: "8px",
                            cursor: isUploadingImage ? "not-allowed" : "pointer",
                            fontSize: "13px",
                            fontWeight: "600",
                            transition: "all 0.2s ease",
                          }}
                        >
                          {isUploadingImage ? (
                            <span style={{ fontSize: "12px" }}>Uploading...</span>
                          ) : (
                            <>
                              <Upload size={16} />
                              Upload Image
                            </>
                          )}
                          <input
                            disabled={!canAccess("banner.update") || isUploadingImage}
                            type="file"
                            style={{ display: "none" }}
                            accept="image/*"
                            onChange={async (e) => {
                              if (!canAccess("banner.update")) return;
                              const file = e.target.files[0];
                              if (!file) return;
                              setIsUploadingImage(true);
                              try {
                                const res = await uploadLocationImage(file);
                                const imageUrl = res.url || res.data?.url;
                                if (imageUrl) {
                                  updateMutation.mutate({ ...selectedBanner, image: imageUrl });
                                }
                              } catch {
                                toast.error("Image upload failed");
                              } finally {
                                setIsUploadingImage(false);
                                e.target.value = "";
                              }
                            }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {isLoading && <Loader fullPage={true} text="Loading Banners..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Banners</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search banners"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                setTempFilters(appliedFilters);
                setShowFilters(!showFilters);
              }}
            >
              <Filter size={14} /> Filter
              {(appliedFilters.placement || appliedFilters.format) && (
                <div className={commonStyles.activeFilterDot} />
              )}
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
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Placement</label>
                      <select
                        value={tempFilters.placement}
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, placement: e.target.value })
                        }
                      >
                        <option value="">All Placements</option>
                        <option value="HOME_TOP">HOME_TOP</option>
                        <option value="HOME_MIDDLE">HOME_MIDDLE</option>
                        <option value="HOME_BOTTOM">HOME_BOTTOM</option>
                        <option value="CATEGORY">CATEGORY</option>
                        <option value="PRODUCT">PRODUCT</option>
                      </select>
                    </div>

                    <div className={commonStyles.inputBox}>
                      <label>Format</label>
                      <select
                        value={tempFilters.format}
                        onChange={(e) => setTempFilters({ ...tempFilters, format: e.target.value })}
                      >
                        <option value="">All Formats</option>
                        <option value="CAROUSEL">CAROUSEL</option>
                        <option value="STATIC">STATIC</option>
                        <option value="GRID">GRID</option>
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

          <PermissionGuard capabilities={["banner.read", "banner.export"]} match="ALL">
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
          {canAccess("banner.create") && (
            <button
              className={commonStyles.primaryBtn}
              onClick={() => {
                if (!canAccess("banner.create")) return;
                setSelectedBanner(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={12} /> Add Banner
            </button>
          )}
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
        <div className={listing.tableScroll}>
          {isError ? (
            <div className={listing.errorState}>
              Unable to load records. <button onClick={() => refetch()}>Retry</button>
            </div>
          ) : (
            <Table
              columns={[selection.column, ...dynamicColumns]}
              data={banners}
              sortConfig={sortConfig}
              onSort={(key) =>
                setSortConfig((prev) => ({
                  key,
                  direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
                }))
              }
            />
          )}
        </div>
        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={data?.total || banners.length}
              onPageChange={setCurrentPage}
              itemName="banners"
            />
          </div>
        )}
      </div>

      <Modal
        isOpen={
          isModalOpen && (selectedBanner ? canAccess("banner.update") : canAccess("banner.create"))
        }
        onClose={() => {
          setIsModalOpen(false);
          setSelectedBanner(null);
        }}
        title={selectedBanner ? "Update Banner" : "Add New Banner"}
        compact={!selectedBanner}
      >
        <BannerForm
          editData={selectedBanner}
          existingData={banners}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedBanner(null);
          }}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ["banners"] })}
        />
      </Modal>
    </div>
  );
};

export default ManageBanner;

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
import {
  fetchBanners,
  removeBanner,
  updateBanner,
  toggleBannerStatus,
} from "../../services/bannerServices";
import { uploadLocationImage } from "../../services/locationServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import BannerForm from "./BannerForm";
import styles from "./banner.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Name", key: "name", sortable: true },
  placement: { header: "Placement", key: "placement", sortable: true },
  format: { header: "Format", key: "format" },
  displayOrder: { header: "Display Order", key: "displayOrder", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageBanner = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedBanner, setSelectedBanner] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatusFilter, setActiveStatusFilter] = useState("All");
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

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [tempSelections, setTempSelections] = useState([]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const [visibleKeys, setVisibleKeys] = useState([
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
  const { data, isLoading } = useQuery({
    queryKey: ["banners", appliedSearch, sortConfig, activeStatusFilter, currentPage],
    queryFn: () =>
      fetchBanners({
        search: appliedSearch || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        isActive: activeStatusFilter === "Active" ? true : activeStatusFilter === "Inactive" ? false : undefined,
        page: currentPage,
        limit: 10
      }),
  });

  const banners = useMemo(() => {
    const list = Array.isArray(data) ? data : (data?.data || []);
    if (activeStatusFilter === "Active") {
      return list.filter(b => b.isActive !== false);
    }
    if (activeStatusFilter === "Inactive") {
      return list.filter(b => b.isActive === false);
    }
    return list;
  }, [data, activeStatusFilter]);

  const updateMutation = useMutation({
    mutationFn: (payload) => updateBanner(selectedBanner._id?.$oid || selectedBanner._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["banners"]);
      const newData = updatedData.data || updatedData;
      setSelectedBanner(newData);
      setEditingField(null);
      setTempSelections([]);
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleBannerStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["banners"]);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: removeBanner,
    onSuccess: () => {
      queryClient.invalidateQueries(["banners"]);
      setSelectedBanner(null);
      setView("list");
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
    if (key === "images") {
      if (tempSelections.length === 0) return toast.error("Please upload at least one image");
      const payload = {
        ...selectedBanner,
        images: tempSelections
      };
      updateMutation.mutate(payload);
      return;
    }

    if (!editValue.toString().trim()) return toast.error("Value cannot be empty");

    const payload = {
      ...selectedBanner,
      [key]: key === "displayOrder" ? Number(editValue) : editValue
    };

    updateMutation.mutate(payload);
  };

  const handleExport = () => {
    exportToCSV(banners, "Banners_Report", visibleKeys);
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
      } else if (key === "name") {
        config.render = (row) => (
          <span
            className={styles.bannerNameLink}
            onClick={() => handleEdit(row)}
          >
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
          <span className={styles.idText}>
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
        <div className={styles.actionBtns}>
          <button
            className={styles.editBtn}
            onClick={() => {
                setSelectedBanner(row);
                setIsModalOpen(true);
            }}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
          <button
            className={styles.deleteBtn}
            title={row.isActive ? "Deactivate" : "Activate"}
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (window.confirm(`Are you sure you want to ${row.isActive ? 'deactivate' : 'activate'} this banner?`)) {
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
            <button
              onClick={handleBackToList}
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
            <h2 className={locationStyles.tableTitle}>Banner Detail</h2>
            
            <button
              style={{
                marginLeft: "auto",
                background: "#ee5d50",
                color: "white",
                border: "none",
                padding: "8px 12px",
                borderRadius: "8px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "5px",
              }}
              onClick={() => {
                const id = selectedBanner._id?.$oid || selectedBanner._id;
                if (window.confirm("Are you sure you want to delete this banner permanently?")) {
                  deleteMutation.mutate(id);
                }
              }}
            >
              <Trash2 size={16} /> Delete Banner
            </button>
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
                { label: "Placement", key: "placement", value: selectedBanner.placement },
                { label: "Format", key: "format", value: selectedBanner.format },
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
                              <option value="BOTH">Both</option>
                            </select>
                          ) : (
                            <input
                              className={locationStyles.inlineInput}
                              value={editValue}
                              type={field.key === "displayOrder" ? "number" : "text"}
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
                          <span className={locationStyles.fieldValue}>
                            {field.value || "---"}
                          </span>
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            onClick={() => {
                              setEditingField(field.key);
                              setEditValue(selectedBanner[field.key]);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              <div className={locationStyles.detailRow} style={{ gridColumn: "1 / -1" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
                  <label className={locationStyles.fieldLabel} style={{ textAlign: "left" }}>Images</label>
                  <div className={styles.imagePreviewWrapper} style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "flex-start" }}>
                      {Array.isArray(selectedBanner.images) && selectedBanner.images.map((imgUrl, i) => (
                        <div key={i} style={{ position: "relative", display: "inline-block" }}>
                          <label 
                            style={{ position: "relative", display: "inline-block", cursor: "pointer", margin: 0 }}
                            onMouseEnter={() => setHoveredIndex(i)}
                            onMouseLeave={() => setHoveredIndex(null)}
                          >
                            <img 
                              src={imgUrl} 
                              alt={`Banner ${i}`} 
                              className={styles.previewImage}
                              style={{ width: "150px", height: "90px", objectFit: "cover", borderRadius: "8px", opacity: isUploadingImage === i ? 0.5 : 1 }}
                            />
                            <div style={{
                              position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderRadius: "8px", opacity: hoveredIndex === i ? 1 : 0, transition: "opacity 0.2s"
                            }}>
                              {isUploadingImage === i ? <span style={{color: "white", fontSize: "12px"}}>Uploading...</span> : <>
                                <Upload color="white" size={24} />
                                <span style={{color: "white", fontSize: "12px", marginTop: "4px", fontWeight: "500"}}>Update</span>
                              </>}
                            </div>
                            <input type="file" style={{ display: "none" }} accept="image/*" onChange={async (e) => {
                              const file = e.target.files[0];
                              if (!file) return;
                              setIsUploadingImage(i);
                              try {
                                const res = await uploadLocationImage(file);
                                const imageUrl = res.url || res.data?.url;
                                if (imageUrl) {
                                  const newImages = [...selectedBanner.images];
                                  newImages[i] = imageUrl;
                                  updateMutation.mutate({ ...selectedBanner, images: newImages });
                                }
                              } catch (err) {
                                toast.error("Image upload failed");
                              } finally {
                                setIsUploadingImage(false);
                                e.target.value = "";
                              }
                            }} />
                          </label>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if(selectedBanner.images.length === 1) return toast.error("At least one image is required");
                              if (window.confirm("Are you sure you want to delete this image?")) {
                                const newImages = selectedBanner.images.filter((_, idx) => idx !== i);
                                updateMutation.mutate({ ...selectedBanner, images: newImages });
                              }
                            }}
                            style={{
                              position: "absolute",
                              top: "-6px",
                              right: "-6px",
                              background: "#ee5d50",
                              color: "white",
                              border: "none",
                              borderRadius: "50%",
                              width: "20px",
                              height: "20px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                              padding: 0,
                              boxShadow: "0 2px 4px rgba(238,93,80,0.3)",
                              zIndex: 10
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                      
                      <div style={{ display: "flex", alignItems: "center", height: "90px" }}>
                        <label style={{ 
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 16px",
                          background: "#f4f7fe",
                          color: "#0F88CA",
                          border: "1px solid #0F88CA",
                          borderRadius: "8px",
                          cursor: isUploadingImage === "new" ? "not-allowed" : "pointer",
                          fontSize: "13px",
                          fontWeight: "600",
                          transition: "all 0.2s ease"
                        }}>
                          {isUploadingImage === "new" ? <span style={{fontSize: "12px"}}>Uploading...</span> : <>
                            <Plus size={16} />
                            Add More
                          </>}
                          <input type="file" style={{ display: "none" }} accept="image/*" disabled={isUploadingImage === "new"} onChange={async (e) => {
                            const file = e.target.files[0];
                            if (!file) return;
                            setIsUploadingImage("new");
                            try {
                              const res = await uploadLocationImage(file);
                              const imageUrl = res.url || res.data?.url;
                              if (imageUrl) {
                                const newImages = [...(selectedBanner.images || []), imageUrl];
                                updateMutation.mutate({ ...selectedBanner, images: newImages });
                              }
                            } catch (err) {
                              toast.error("Image upload failed");
                            } finally {
                              setIsUploadingImage(false);
                              e.target.value = "";
                            }
                          }} />
                        </label>
                      </div>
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
    <div className={styles.container}>
      {isLoading && <Loader fullPage={true} text="Loading Banners..." />}

      <div className={styles.tableHeaderSection}>
        <h2 className={styles.tableTitle}>Banner Management</h2>

        <div className={styles.rightActions}>
          <div className={styles.searchContainer}>
            <input
              type="text"
              placeholder="Search banners..."
              className={styles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
            />
          </div>

          <button className={styles.ghostBtn} onClick={handleExport}>
            <Download size={16} /> Export
          </button>

          <div className={styles.relative}>
            <button
              className={styles.ghostBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={16} /> Settings
            </button>

            {showColManager && (
              <>
                <div
                  className={styles.invisibleOverlay}
                  onClick={() => setShowColManager(false)}
                />
                <div className={styles.colDropdown}>
                  <div className={styles.dropdownHeader}>
                    <span>Manage Columns</span>
                    <X
                      size={14}
                      className={styles.cursorPointer}
                      onClick={() => setShowColManager(false)}
                    />
                  </div>
                  <div className={styles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={styles.colOption}>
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
            className={styles.primaryBtn}
            onClick={() => {
              setSelectedBanner(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={12} /> Add Banner
          </button>
        </div>
      </div>

      <div className={usersStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatusFilter === s ? usersStyles.tabActive : usersStyles.tab}
            onClick={() => {
              setActiveStatusFilter(s);
              setCurrentPage(1);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={styles.tableCard}>
        <Table
          columns={dynamicColumns}
          data={banners}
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

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedBanner(null);
        }}
        title={selectedBanner ? "Update Banner" : "Add New Banner"}
      >
        <BannerForm
          editData={selectedBanner}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedBanner(null);
          }}
          onSuccess={() => queryClient.invalidateQueries(["banners"])}
        />
      </Modal>
    </div>
  );
};

export default ManageBanner;

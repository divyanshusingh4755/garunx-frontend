import PermissionGuard from "../../../components/RBAC/PermissionGuard";
import detailStyles from "../cityStateDetail.module.css";
import listing from "../../../styles/listing.module.css";
import axiosInstance from "../../../api/axiosInstance";
import React, { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Filter,
  Download,
  X,
  Check,
  ArrowLeft,
  Settings2,
  Tag,
  UserCheck,
  Upload,
} from "lucide-react";
import {
  updateState,
  toggleStateStatus,
  uploadLocationImage,
} from "../../../services/locationServices";
import usersStyles from "../../Users/users.module.css";
import useListingSelection from "../../../components/UI/Table/useListingSelection";
import Table from "../../../components/UI/Table/Table";
import Modal from "../../../components/UI/Modal/Modal";
import Loader from "../../../components/UI/Loader/Loader";
import StateForm from "./StateForm";
import RichTextEditor from "../../../components/UI/RichTextEditor";
import Pagination from "../../../components/UI/Pagination/Pagination";
import styles from "./addState.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../hooks/useDebouncedSearch";

const MASTER_COLUMN_CONFIGS = {
  image: { header: "IMG", key: "image", width: "80px", minWidth: "80px" },
  state: { header: "State Name", key: "state", sortable: true },
  gstCode: { header: "GST Code", key: "gstCode", sortable: true },
  _id: { header: "ID", key: "_id" },
  country: { header: "Country", key: "country", sortable: true },
  description: { header: "Description", key: "description" },
  status: { header: "Status", key: "status" },
};

const AddState = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedState, setSelectedState] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Search & Filter States
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    state: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    state: "",
  });

  const {
    search: quickSearch,
    setSearch: setQuickSearch,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: (value) => {
      setAppliedFilters((previous) => ({ ...previous, searchTerm: value }));
      setTempFilters((previous) => ({ ...previous, searchTerm: value }));
      setCurrentPage(1);
    },
  });

  const handleApplyFilters = () => {
    const searchTerm = quickSearch.trim();
    submitSearch(searchTerm);
    const nextFilters = { ...tempFilters, searchTerm };
    setAppliedFilters(nextFilters);
    setTempFilters(nextFilters);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    clearSearch();
    const reset = { searchTerm: "", state: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "image",
    "state",
    "gstCode",
    "country",
    "description",
    "status",
  ]);

  // Edit Inline States (for Detail View)
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // --- Fetch Data ---
  // NOTE: Backend uses 'isActive' not 'status', and sortBy must use actual field names
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["states", appliedFilters, sortConfig, activeStatus, currentPage],
    queryFn: async () => {
      const fetchPage = (page) =>
        axiosInstance
          .get("/state/admin", {
            params: {
              searchTerm: appliedFilters.searchTerm || undefined,
              stateFilter: appliedFilters.state || undefined,
              sortBy: sortConfig.key === "state" ? "name" : sortConfig.key,
              sortOrder: sortConfig.direction,
              isActive:
                activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
              page,
              limit: itemsPerPage,
            },
          })
          .then(({ data }) => ({
            ...data,
            data: data.data.map((row) => ({ ...row, id: row._id, state: row.name })),
          }));
      const response = await fetchPage(currentPage);
      const pageCount = Math.max(1, response?.totalPages ?? 1);
      return currentPage > pageCount ? fetchPage(pageCount) : response;
    },
  });

  const states = useMemo(() => {
    // fetchAllStates already returns a normalized array directly
    const list = Array.isArray(data) ? data : data?.data || [];
    if (!Array.isArray(list)) return [];
    // Backend-side filtering by isActive is done via params
    // but client-side filter as fallback
    if (activeStatus === "Active") {
      return list.filter((s) => s.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((s) => s.isActive === false);
    }
    return list;
  }, [data, activeStatus]);

  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const pageToShow = Math.min(currentPage, totalPages);

  const paginatedData = states;

  const updateMutation = useMutation({
    mutationFn: (payload) => updateState(selectedState._id?.$oid || selectedState._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({ queryKey: ["states"] });
      const newData = updatedData.data || updatedData;
      setSelectedState(newData);
      setEditingField(null);
      // Redundant toast removed: toast.success("State updated successfully!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Update failed");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleStateStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["states"] });
    },
  });

  // Handlers
  const handleEdit = (item) => {
    setSelectedState(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedState(null);
    setEditingField(null);
  };

  const selection = useListingSelection(
    paginatedData,
    JSON.stringify([currentPage, activeStatus, appliedFilters, sortConfig]),
    isLoading || !!isError || isFetching,
  );
  const handleExport = () => selection.runExport("/state/export", "stateIds", "States_Report");

  const toggleColumn = (key) => {
    setVisibleKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleInlineUpdate = (key) => {
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      ...selectedState,
      state: key === "state" ? editValue : selectedState.state,
      country: key === "country" ? editValue : selectedState.country || "India",
      description: key === "description" ? editValue : selectedState.description,
      gstCode: key === "gstCode" ? editValue : selectedState.gstCode,
    };
    updateMutation.mutate(payload);
  };

  const handleImageUpdate = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url && selectedState) {
        updateMutation.mutate({
          ...selectedState,
          image: url,
        });
      }
    } catch (err) {
      console.error("Image update failed:", err);
    }
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "image") {
        config.render = (row) => (
          <div className={styles.tableImgContainer}>
            {row.image ? (
              <img src={row.image} alt="" className={styles.tableImg} />
            ) : (
              <Tag size={18} color="#A3AED0" />
            )}
          </div>
        );
      } else if (key === "_id") {
        config.render = (row) => (
          <span style={{ fontSize: "12px", color: "#707eae" }}>
            {(row._id?.$oid || row._id || "").slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "state") {
        config.render = (row) => (
          <span className={styles.locationNameLink} onClick={() => handleEdit(row)}>
            {row.state}
          </span>
        );
      } else if (key === "description") {
        config.render = (row) => (
          <div
            style={{
              maxWidth: "300px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {row.description}
          </div>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const isRowActive = row.status !== false && row.isActive !== false;
          return (
            <span className={isRowActive ? usersStyles.statusActive : usersStyles.statusInactive}>
              {isRowActive ? "Active" : "Inactive"}
            </span>
          );
        };
      }

      cols.push(config);
    });

    // Always add Actions
    cols.push({
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button className={commonStyles.editBtn} onClick={() => handleEdit(row)} title="Edit">
            <Pencil size={16} />
          </button>
          <PermissionGuard capability="state.status">
            <button
              className={commonStyles.deleteBtn}
              title={row.status !== false && row.isActive !== false ? "Deactivate" : "Activate"}
              onClick={() => {
                const stateId = row._id?.$oid || row._id;
                const isRowActive = row.status !== false && row.isActive !== false;
                if (
                  window.confirm(
                    `Are you sure you want to ${isRowActive ? "deactivate" : "activate"} this state?`,
                  )
                ) {
                  statusMutation.mutate({ id: stateId, currentStatus: isRowActive });
                }
              }}
            >
              {row.status !== false && row.isActive !== false ? (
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
  }, [visibleKeys, statusMutation]);

  if (view === "detail" && selectedState) {
    return (
      <div className={detailStyles.container}>
        <div className={detailStyles.tableHeaderSection}>
          <div className={detailStyles.tableHeaderSection}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={detailStyles.tableTitle}>State Details</h2>
          </div>
        </div>

        <div className={detailStyles.tabNav}>
          <span className={detailStyles.activeTab}>Details Overview</span>
        </div>

        <div className={detailStyles.detailViewContainer}>
          {[
            { label: "State Name", key: "state", value: selectedState.state },
            {
              label: "Country",
              key: "country",
              value: selectedState.country || "India",
            },
            {
              label: "Description",
              key: "description",
              value: selectedState.description,
            },
            {
              label: "GST Code",
              key: "gstCode",
              value: selectedState.gstCode,
            },
          ].map((field) => (
            <div
              key={field.key}
              className={`${detailStyles.detailRow} ${field.key === "description" ? detailStyles.fullRow : ""}`}
            >
              <div className={detailStyles.inlineRowWrapper}>
                <label className={detailStyles.fieldLabel}>{field.label}</label>
                <div className={detailStyles.fieldValueWrapper}>
                  {editingField === field.key ? (
                    <div className={detailStyles.editInputGroup}>
                      {field.key === "description" ? (
                        <div className={detailStyles.richEditor}>
                          <RichTextEditor value={editValue} onChange={(val) => setEditValue(val)} />
                        </div>
                      ) : (
                        <input
                          className={detailStyles.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        />
                      )}
                      <PermissionGuard capability="state.update">
                        <Check
                          size={18}
                          className={detailStyles.saveIcon}
                          onClick={() => handleInlineUpdate(field.key)}
                        />
                      </PermissionGuard>
                      <X
                        size={18}
                        className={detailStyles.cancelIcon}
                        onClick={() => setEditingField(null)}
                      />
                    </div>
                  ) : (
                    <>
                      {field.key === "description" ? (
                        <div
                          className={detailStyles.fieldValue}
                          dangerouslySetInnerHTML={{ __html: field.value || "N/A" }}
                          style={{ flex: 1 }}
                        />
                      ) : (
                        <span className={detailStyles.fieldValue}>{field.value || "N/A"}</span>
                      )}
                      <PermissionGuard capability="state.update">
                        <Pencil
                          size={18}
                          className={detailStyles.editIcon}
                          onClick={() => {
                            setEditingField(field.key);
                            setEditValue(field.value || "");
                          }}
                        />
                      </PermissionGuard>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}

          <div className={`${detailStyles.detailRow} ${detailStyles.imageRow}`}>
            <div className={detailStyles.inlineRowWrapper}>
              <label className={detailStyles.fieldLabel}>Preview Image</label>
              <div className={detailStyles.fieldValueWrapper}>
                <div
                  className={detailStyles.detailImageContainer}
                  onClick={() => document.getElementById("stateDetailImageInput").click()}
                >
                  {selectedState?.image ? (
                    <div className={detailStyles.detailImageWrapper}>
                      <img
                        src={selectedState.image}
                        alt="State Preview"
                        className={detailStyles.detailPreviewImg}
                      />
                      <div className={detailStyles.imageEditOverlay}>
                        <Upload size={20} />
                        <span>Change Image</span>
                      </div>
                    </div>
                  ) : (
                    <div className={detailStyles.detailImageFallback}>
                      <Tag size={48} color="#a3aed0" />
                      <span>Upload Image</span>
                    </div>
                  )}
                  <input
                    id="stateDetailImageInput"
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={handleImageUpdate}
                  />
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
      {isLoading && <Loader fullPage={true} text="Loading States..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>State Management</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          {/* Search Bar grouped with buttons */}
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search states"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={14} /> Filter
              {(appliedFilters.state || appliedFilters.searchTerm) && (
                <span className={styles.activeFilterDot}></span>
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
                    <span>Filter States</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>State Name</label>
                      <input
                        placeholder="Filter by state"
                        value={tempFilters.state}
                        onChange={(e) => setTempFilters({ ...tempFilters, state: e.target.value })}
                      />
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

          <PermissionGuard capabilities={["state.read", "state.export"]} match="ALL">
            <button
              className={commonStyles.secondaryBtn}
              onClick={handleExport}
              disabled={selection.disabled}
              title="Select records to export"
            >
              <Download size={14} /> {selection.label}
            </button>
          </PermissionGuard>

          {/* Column Manager */}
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
                          onChange={() => toggleColumn(key)}
                        />
                        {MASTER_COLUMN_CONFIGS[key].header}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <PermissionGuard capability="state.create">
            <button className={commonStyles.primaryBtn} onClick={() => setIsModalOpen(true)}>
              <Plus size={16} /> Add State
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
            loading={isLoading}
            data={paginatedData}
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
              totalItems={data?.total ?? 0}
              onPageChange={setCurrentPage}
              itemName="states"
            />
          </div>
        )}
      </div>

      <PermissionGuard capability="state.create">
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title="Add New State"
          compact
        >
          <StateForm
            onClose={() => setIsModalOpen(false)}
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ["states"] })}
          />
        </Modal>
      </PermissionGuard>
    </div>
  );
};

export default AddState;

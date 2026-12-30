import PermissionGuard from "../../../components/RBAC/PermissionGuard";
import detailStyles from "../cityStateDetail.module.css";
import listing from "../../../styles/listing.module.css";
import axiosInstance from "../../../api/axiosInstance";
import React, { useState, useMemo, useCallback } from "react";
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
  AlertTriangle,
  CheckCircle,
  Loader2,
  Upload,
} from "lucide-react";
import {
  fetchAllStates,
  updateCity,
  toggleCityStatus,
  updateCityStatusAPI,
  uploadLocationImage,
} from "../../../services/locationServices";
import usersStyles from "../../Users/users.module.css";
import useListingSelection from "../../../components/UI/Table/useListingSelection";
import Table from "../../../components/UI/Table/Table";
import Modal from "../../../components/UI/Modal/Modal";
import Loader from "../../../components/UI/Loader/Loader";
import CityForm from "./CityForm";
import RichTextEditor from "../../../components/UI/RichTextEditor";
import Pagination from "../../../components/UI/Pagination/Pagination";
import styles from "./addCity.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../hooks/useDebouncedSearch";

const MASTER_COLUMN_CONFIGS = {
  image: { header: "IMG", key: "image", width: "80px", minWidth: "80px" },
  city: { header: "City Name", key: "city", sortable: true },
  _id: { header: "ID", key: "_id" },
  state: { header: "State", key: "state", sortable: false },
  description: { header: "Description", key: "description" },
  status: { header: "Status", key: "status" },
};

const AddCity = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedCity, setSelectedState] = useState(null);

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
    city: "",
    state: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    city: "",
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
    const reset = { searchTerm: "", city: "", state: "" };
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
    "city",
    "state",
    "description",
    "status",
  ]);

  // Edit Inline States (for Detail View)
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // Diagnosis Modal states
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [cityToDeactivate, setCityToDeactivate] = useState(null);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);

  // --- Fetch Data ---
  // NOTE: Backend uses 'isActive' not 'status', sortBy must use backend field names
  const {
    data: cities,
    isLoading,
    isError: isCitiesError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["cities", appliedFilters, sortConfig, activeStatus, currentPage],
    queryFn: async () => {
      const fetchPage = (page) =>
        axiosInstance
          .get("/city/admin", {
            params: {
              searchTerm: appliedFilters.searchTerm || undefined,
              cityFilter: appliedFilters.city || undefined,
              stateIdFilter: appliedFilters.state || undefined,
              sortBy: sortConfig.key === "city" ? "name" : sortConfig.key,
              sortOrder: sortConfig.direction,
              isActive:
                activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
              page,
              limit: itemsPerPage,
            },
          })
          .then(({ data }) => ({
            ...data,
            data: data.data.map((row) => ({
              ...row,
              id: row._id,
              city: row.name,
              state: row.stateId?.name,
              stateIdVal: row.stateId?._id,
            })),
          }));
      const response = await fetchPage(currentPage);
      const pageCount = Math.max(1, response?.totalPages ?? 1);
      return currentPage > pageCount ? fetchPage(pageCount) : response;
    },
  });

  // Fetch states for filter dropdown
  const { data: statesList = [] } = useQuery({
    queryKey: ["allStates"],
    queryFn: () => fetchAllStates({ limit: 100 }),
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateCity(selectedCity._id?.$oid || selectedCity._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({ queryKey: ["cities"] });
      const newData = updatedData.data || updatedData;

      // Normalize to match UI expectations
      const normalizedData = {
        ...newData,
        id: newData._id?.$oid || newData._id,
        city: newData.name || newData.city,
        state: newData.stateId?.name || newData.state,
        stateIdVal: newData.stateId?._id || newData.stateId,
      };

      // If state is missing (because backend didn't populate), try to find it from statesList
      if (!normalizedData.state && normalizedData.stateIdVal) {
        const foundState = statesList.find((s) => s.id === normalizedData.stateIdVal);
        if (foundState) {
          normalizedData.state = foundState.state || foundState.name;
        }
      }

      setSelectedState(normalizedData);
      setEditingField(null);
    },
  });

  const filteredData = useMemo(() => {
    // fetchAllCities returns normalized array directly
    const list = Array.isArray(cities) ? cities : cities?.data || [];
    if (!Array.isArray(list)) return [];
    // Backend-side filtering by isActive done via params, client-side as fallback
    if (activeStatus === "Active") {
      return list.filter((c) => c.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((c) => c.isActive === false);
    }
    return list;
  }, [cities, activeStatus]);

  const totalPages = Math.max(1, cities?.totalPages ?? 1);
  const pageToShow = Math.min(currentPage, totalPages);

  const paginatedData = filteredData;

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleCityStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cities"] });
    },
  });

  const { mutate: mutateStatus } = statusMutation;

  const handleToggleStatus = useCallback(
    async (row) => {
      const cityId = row._id?.$oid || row._id;
      const isActive = row.status !== false && row.isActive !== false;

      if (!isActive) {
        if (window.confirm("Are you sure you want to activate this city?")) {
          mutateStatus({ id: cityId, currentStatus: false });
        }
        return;
      }

      setCityToDeactivate(row);
      setDiagnosisData(null);
      setIsCheckingDiagnosis(true);
      try {
        const response = await updateCityStatusAPI(
          cityId,
          { status: false, isActive: false, confirmed: false },
          true,
        );
        setDiagnosisData(response.data || response);
        setDiagnosisModalOpen(true);
      } catch (error) {
        toast.error(
          error?.response?.data?.message || error?.message || "Unable to check city dependencies",
        );
      } finally {
        setIsCheckingDiagnosis(false);
      }
    },
    [mutateStatus],
  );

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
    isLoading || !!isCitiesError || isFetching,
  );
  const handleExport = () => selection.runExport("/city/export-cities", "cityIds", "Cities_Report");

  const toggleColumn = (key) => {
    setVisibleKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleInlineUpdate = (key) => {
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      stateId: key === "state" ? editValue : selectedCity.stateIdVal,
      city: key === "city" ? editValue : selectedCity.city,
      description: key === "description" ? editValue : selectedCity.description,
      image: selectedCity.image,
    };
    updateMutation.mutate(payload);
  };

  const handleImageUpdate = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url && selectedCity) {
        updateMutation.mutate({
          stateId: selectedCity.stateIdVal,
          city: selectedCity.city,
          description: selectedCity.description,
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
      } else if (key === "city") {
        config.render = (row) => (
          <span className={styles.locationNameLink} onClick={() => handleEdit(row)}>
            {row.city}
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
          <PermissionGuard capability="city.status">
            <button
              className={commonStyles.deleteBtn}
              title={row.status !== false ? "Deactivate" : "Activate"}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleToggleStatus(row);
              }}
              disabled={
                isCheckingDiagnosis &&
                cityToDeactivate &&
                (cityToDeactivate._id?.$oid || cityToDeactivate._id) === (row._id?.$oid || row._id)
              }
            >
              {isCheckingDiagnosis &&
              cityToDeactivate &&
              (cityToDeactivate._id?.$oid || cityToDeactivate._id) ===
                (row._id?.$oid || row._id) ? (
                <Loader2 className={usersStyles.spin} size={16} color="#dc2626" />
              ) : row.status !== false && row.isActive !== false ? (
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
  }, [visibleKeys, isCheckingDiagnosis, cityToDeactivate, handleToggleStatus]);

  if (view === "detail" && selectedCity) {
    return (
      <div className={detailStyles.container}>
        <div className={detailStyles.tableHeaderSection}>
          <div className={detailStyles.tableHeaderSection}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={detailStyles.tableTitle}>City Details</h2>
          </div>
        </div>

        <div className={detailStyles.tabNav}>
          <span className={detailStyles.activeTab}>Details Overview</span>
        </div>

        <div className={detailStyles.detailViewContainer}>
          {[
            { label: "City Name", key: "city", value: selectedCity.city },
            { label: "State", key: "state", value: selectedCity.state },
            {
              label: "Description",
              key: "description",
              value: selectedCity.description,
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
                      {field.key === "state" ? (
                        <select
                          className={detailStyles.inlineSelect}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        >
                          <option value="">Select State</option>
                          {statesList.map((s) => (
                            <option key={s._id} value={s.id}>
                              {s.state}
                            </option>
                          ))}
                        </select>
                      ) : field.key === "description" ? (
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
                      <PermissionGuard capability="city.update">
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
                      <PermissionGuard capability="city.update">
                        <Pencil
                          size={18}
                          className={detailStyles.editIcon}
                          onClick={() => {
                            setEditingField(field.key);
                            setEditValue(
                              field.key === "state"
                                ? selectedCity.stateIdVal || ""
                                : field.value || "",
                            );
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
                  onClick={() => document.getElementById("cityDetailImageInput").click()}
                >
                  {selectedCity?.image ? (
                    <div className={detailStyles.detailImageWrapper}>
                      <img
                        src={selectedCity.image}
                        alt="City Preview"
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
                    id="cityDetailImageInput"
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
      {isLoading && <Loader fullPage={true} text="Loading Cities..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>City Management</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          {/* Search Bar grouped with buttons */}
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search cities"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={14} /> Filter
              {(appliedFilters.city || appliedFilters.searchTerm || appliedFilters.state) && (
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
                    <span>Filter Cities</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>City Name</label>
                      <input
                        placeholder="Filter by city"
                        value={tempFilters.city}
                        onChange={(e) => setTempFilters({ ...tempFilters, city: e.target.value })}
                      />
                    </div>
                    <div className={styles.inputBox}>
                      <label>State</label>
                      <select
                        value={tempFilters.state}
                        onChange={(e) => setTempFilters({ ...tempFilters, state: e.target.value })}
                      >
                        <option value="">All States</option>
                        {statesList.map((s) => (
                          <option key={s._id} value={s.id}>
                            {s.state}
                          </option>
                        ))}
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

          <PermissionGuard capabilities={["city.read", "city.export"]} match="ALL">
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

          <PermissionGuard capability="city.create">
            <button className={commonStyles.primaryBtn} onClick={() => setIsModalOpen(true)}>
              <Plus size={16} /> Add City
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
        {isCitiesError && (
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
              totalItems={cities?.total ?? 0}
              onPageChange={setCurrentPage}
              itemName="cities"
            />
          </div>
        )}
      </div>

      <PermissionGuard capability="city.create">
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title="Add New City"
          compact
        >
          <CityForm
            onClose={() => setIsModalOpen(false)}
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ["cities"] })}
          />
        </Modal>
      </PermissionGuard>

      {/* Diagnosis Modal */}
      {diagnosisModalOpen && cityToDeactivate && (
        <PermissionGuard capability="city.status">
          <Modal
            isOpen={diagnosisModalOpen}
            onClose={() => setDiagnosisModalOpen(false)}
            title="Deactivation Impact Analysis"
          >
            <div style={{ padding: "16px 24px", maxWidth: "650px", width: "100%" }}>
              <div
                style={{
                  display: "flex",
                  gap: "16px",
                  marginBottom: "20px",
                  alignItems: "flex-start",
                  background: "#fef2f2",
                  padding: "16px",
                  borderRadius: "12px",
                  border: "1px solid #fee2e2",
                }}
              >
                <div
                  style={{
                    background: "#fee2e2",
                    padding: "10px",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AlertTriangle size={24} color="#ef4444" />
                </div>
                <div>
                  <h3 style={{ color: "#b91c1c", fontSize: "16px", margin: 0, fontWeight: 600 }}>
                    Warning: Action Required
                  </h3>
                  <p style={{ color: "#991b1b", fontSize: "14px", margin: "4px 0 0 0" }}>
                    Deactivating this city will affect other dependent records. Please review the
                    impact below.
                  </p>
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: "20px",
                  borderRadius: "12px",
                  marginBottom: "24px",
                  border: "1px solid #e2e8f0",
                  maxHeight: "400px",
                  overflowY: "auto",
                }}
              >
                <h4
                  style={{
                    fontSize: "15px",
                    fontWeight: 600,
                    color: "#334155",
                    marginBottom: "16px",
                    paddingBottom: "10px",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  Dependency Impact Analysis
                </h4>

                {diagnosisData ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {Object.entries(diagnosisData)
                      .filter(([k]) => k !== "success" && k !== "message" && k !== "status")
                      .map(([key, val]) => {
                        const lowerKey = key.toLowerCase();
                        if (lowerKey.includes("count")) return null;

                        const renderItem = (item) => {
                          if (typeof item === "string" || typeof item === "number") return item;
                          if (typeof item === "object" && item !== null) {
                            return (
                              item.name ||
                              item.title ||
                              item.firstName ||
                              item.serviceName ||
                              item.packageName ||
                              item.tierName ||
                              item.city ||
                              item.location ||
                              item._id ||
                              JSON.stringify(item)
                            );
                          }
                          return String(item);
                        };

                        let hasContent = false;
                        if (Array.isArray(val)) {
                          hasContent = val.length > 0;
                        } else if (typeof val === "object" && val !== null) {
                          const objEntries = Object.entries(val).filter(
                            ([subKey]) => !subKey.toLowerCase().includes("count"),
                          );
                          hasContent = objEntries.some(([, subVal]) => {
                            if (Array.isArray(subVal)) return subVal.length > 0;
                            return !!subVal;
                          });
                        }
                        if (!hasContent) return null;

                        return (
                          <div
                            key={key}
                            style={{
                              background: "#fff",
                              padding: "12px 16px",
                              borderRadius: "8px",
                              border: "1px solid #cbd5e1",
                            }}
                          >
                            <div
                              style={{
                                fontWeight: 600,
                                color: "#475569",
                                textTransform: "capitalize",
                                marginBottom:
                                  Array.isArray(val) || typeof val === "object" ? "8px" : "0",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                              }}
                            >
                              <span>{key.replace(/([A-Z])/g, " $1").trim()}</span>
                              {!Array.isArray(val) && typeof val !== "object" && (
                                <span
                                  style={{
                                    color: "#ef4444",
                                    fontWeight: 700,
                                    background: "#fef2f2",
                                    padding: "2px 8px",
                                    borderRadius: "12px",
                                    fontSize: "13px",
                                  }}
                                >
                                  {String(val)}
                                </span>
                              )}
                            </div>

                            {(Array.isArray(val) || typeof val === "object") && val !== null && (
                              <div
                                style={{
                                  padding: "10px",
                                  background: "#f1f5f9",
                                  borderRadius: "6px",
                                  fontSize: "13px",
                                  color: "#334155",
                                }}
                              >
                                {Array.isArray(val) ? (
                                  val.length > 0 ? (
                                    <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                      {val.map((item, i) => (
                                        <li
                                          key={i}
                                          style={{ marginBottom: "4px", wordBreak: "break-word" }}
                                        >
                                          {renderItem(item)}
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                                      None
                                    </span>
                                  )
                                ) : (
                                  <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                    {Object.entries(val)
                                      .map(([subKey, subVal]) => {
                                        const lk = subKey.toLowerCase();
                                        if (lk.includes("count")) return null;

                                        if (Array.isArray(subVal)) {
                                          if (subVal.length === 0) return null;
                                          return (
                                            <li key={subKey} style={{ marginBottom: "8px" }}>
                                              <strong
                                                style={{
                                                  textTransform: "capitalize",
                                                  color: "#475569",
                                                }}
                                              >
                                                {subKey.replace(/([A-Z])/g, " $1").trim()}:
                                              </strong>
                                              <ul
                                                style={{ margin: "4px 0 0 16px", paddingLeft: "0" }}
                                              >
                                                {subVal.map((item, i) => (
                                                  <li
                                                    key={i}
                                                    style={{
                                                      marginBottom: "4px",
                                                      wordBreak: "break-word",
                                                    }}
                                                  >
                                                    {renderItem(item)}
                                                  </li>
                                                ))}
                                              </ul>
                                            </li>
                                          );
                                        } else {
                                          if (!subVal) return null;
                                          return (
                                            <li key={subKey} style={{ marginBottom: "8px" }}>
                                              <strong
                                                style={{
                                                  textTransform: "capitalize",
                                                  color: "#475569",
                                                }}
                                              >
                                                {subKey.replace(/([A-Z])/g, " $1").trim()}:
                                              </strong>
                                              <span
                                                style={{
                                                  marginLeft: "8px",
                                                  wordBreak: "break-word",
                                                }}
                                              >
                                                {renderItem(subVal)}
                                              </span>
                                            </li>
                                          );
                                        }
                                      })
                                      .filter(Boolean)}
                                    {Object.keys(val).length === 0 && (
                                      <li
                                        style={{
                                          color: "#94a3b8",
                                          fontStyle: "italic",
                                          listStyle: "none",
                                        }}
                                      >
                                        None
                                      </li>
                                    )}
                                  </ul>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    {Object.keys(diagnosisData).filter(
                      (k) => k !== "success" && k !== "message" && k !== "status",
                    ).length === 0 && (
                      <div style={{ textAlign: "center", padding: "20px", color: "#64748b" }}>
                        <CheckCircle size={32} color="#10b981" style={{ marginBottom: "8px" }} />
                        <p style={{ margin: 0 }}>No dependencies found. Safe to deactivate.</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ textAlign: "center", padding: "20px", color: "#64748b" }}>
                    <Loader2
                      className={usersStyles.spin}
                      size={24}
                      style={{ margin: "0 auto 10px", color: "#1089CB" }}
                    />
                    <p>Loading impact data...</p>
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  paddingTop: "16px",
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <button
                  className={usersStyles.secondaryBtn}
                  onClick={() => setDiagnosisModalOpen(false)}
                  style={{ padding: "8px 24px" }}
                >
                  Cancel
                </button>
                <button
                  className={usersStyles.addNewBtn}
                  style={{
                    background: "#dc2626",
                    color: "white",
                    padding: "8px 24px",
                    borderRadius: "6px",
                    fontWeight: "500",
                    transition: "background 0.2s",
                    border: "none",
                    outline: "none",
                    cursor: "pointer",
                  }}
                  disabled={!diagnosisData || statusMutation.isPending}
                  onClick={async () => {
                    const cId = cityToDeactivate._id?.$oid || cityToDeactivate._id;
                    try {
                      await updateCityStatusAPI(
                        cId,
                        { status: false, isActive: false, confirmed: true },
                        false,
                      );
                      queryClient.invalidateQueries({ queryKey: ["cities"] });
                      setDiagnosisModalOpen(false);
                    } catch (err) {
                      console.error("Deactivation failed", err);
                    }
                  }}
                >
                  {statusMutation.isPending || isCheckingDiagnosis ? (
                    <Loader2 size={18} className={usersStyles.spin} />
                  ) : (
                    "Proceed with Deactivation"
                  )}
                </button>
              </div>
            </div>
          </Modal>
        </PermissionGuard>
      )}
    </div>
  );
};

export default AddCity;

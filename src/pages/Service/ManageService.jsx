import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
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
  Briefcase,
  Eye,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  UserCheck
} from "lucide-react";
import {
  fetchServices,
  removeService,
  updateService,
  toggleServiceStatus
} from "../../services/serviceServices";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import ServiceForm from "./ServiceForm";
import SubserviceForm from "./SubserviceForm";
import styles from "./manageService.module.css";
import usersStyles from "../Users/users.module.css";
import { fetchCategories } from "../../services/categoryServices";
import { toast } from "react-hot-toast";


const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  const possibleId = obj._id || obj.id;
  if (possibleId && typeof possibleId === "object" && possibleId.$oid) return possibleId.$oid;
  if (typeof possibleId === "string") return possibleId;
  if (obj.data) return findId(obj.data);
  if (obj.result) return findId(obj.result);
  if (obj.$oid) return obj.$oid;
  return null;
};

const MASTER_COLUMN_CONFIGS = {
  name: { header: "SERVICE NAME", key: "name", sortable: true },
  category: { header: "CATEGORY", key: "category", sortable: true },
  locations: { header: "LOCATIONS", key: "locations" },
  tiers: { header: "TIERS", key: "tiers" },
  isActive: { header: "STATUS", key: "isActive" },
};

const ManageService = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedService, setSelectedService] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [editingSubservice, setEditingSubservice] = useState(null);

  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedFilters, setAppliedFilters] = useState({
    category: "",
  });
  const [tempFilters, setTempFilters] = useState({
    category: "",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "category",
    "locations",
    "tiers",
    "isActive",
  ]);

  // --- Fetch Data ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["allCategoriesForServiceAdd"],
    queryFn: () => fetchCategories({})
  });
  const categoriesList = useMemo(() => {
    console.log("📡 [ManageService API Debug]: categoriesRes:", categoriesRes);
    if (!categoriesRes) return [];

    // Check all possible response structures
    const raw = categoriesRes.categories || categoriesRes.data || categoriesRes;
    let list = [];

    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw?.data && Array.isArray(raw.data)) {
      list = raw.data;
    } else if (typeof raw === 'object' && raw !== null) {
      // If it's a single object that might contain the list, try to find it
      const possibleKeys = Object.keys(raw).filter(k => Array.isArray(raw[k]));
      if (possibleKeys.length > 0) list = raw[possibleKeys[0]];
    }

    console.log("✅ [ManageService Parsed Categories]:", list);
    return list;
  }, [categoriesRes]);

  const { data: services, isLoading, isFetching } = useQuery({
    queryKey: ["services", page, activeStatus, appliedFilters],
    queryFn: () => fetchServices({
      page,
      limit: 10,
      isActive: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
      category: appliedFilters.category || undefined
    }),
    placeholderData: (previousData) => previousData,
  });

  // Switch to full API based logic with live search
  const displayServices = useMemo(() => {
    let filtered = Array.isArray(services?.data) ? services.data : [];

    // Local Status Filtering
    if (activeStatus === "Active") {
      filtered = filtered.filter(s => s.isActive !== false);
    } else if (activeStatus === "Inactive") {
      filtered = filtered.filter(s => s.isActive === false);
    }

    if (!searchTerm) return filtered;

    const lowerSearch = searchTerm.toLowerCase();
    return filtered.filter(s => {
      const nameMatch = s.name?.toLowerCase().includes(lowerSearch);
      const categoryMatch = s.category?.toLowerCase().includes(lowerSearch);
      const locationMatch = s.locations?.some(loc => {
        const locName = typeof loc === 'string' ? loc : (loc.name || loc.cityName || "");
        return locName.toLowerCase().includes(lowerSearch);
      });

      return nameMatch || categoryMatch || locationMatch;
    });
  }, [services, searchTerm, activeStatus]);

  // Sync selected service when data updates
  React.useEffect(() => {
    if (view === "detail" && selectedService) {
      const currentId = findId(selectedService);
      const updated = services?.data?.find(s => findId(s) === currentId);
      if (updated && JSON.stringify(updated) !== JSON.stringify(selectedService)) {
        setSelectedService(updated);
      }
    }
  }, [services, view, selectedService]);

  const deleteMutation = useMutation({
    mutationFn: removeService,
    onSuccess: () => queryClient.invalidateQueries(["services"]),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateService(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(["services"]);
      setEditingField(null);
    },
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleServiceStatus(id, currentStatus),
    onSuccess: () => queryClient.invalidateQueries(["services"]),
  });

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const handleEditClick = (field, value) => {
    setEditingField(field);
    setEditValue(value);
  };

  const handleSaveInline = (field) => {
    const id = findId(selectedService);
    updateMutation.mutate({
      id,
      data: { [field]: editValue },
    });
  };

  const handleDelete = (row) => {
    const id = findId(row);
    if (window.confirm("Are you sure you want to deactivate this service?")) {
      deleteMutation.mutate(id);
    }
  };

  // --- Table Rendering Helpers ---
  const renderCell = (row, key) => {
    const value = row[key];

    switch (key) {
      case "name":
        return (
          <span
            className={usersStyles.clickableName}
            onClick={() => {
              const loc = row.locations?.[0];
              const locName = typeof loc === 'string' ? loc : (loc?.name || loc?.cityName || "");
              navigate(`/services/${findId(row)}`, { state: { initialLocation: locName } });
            }}
          >
            {value}
          </span>
        );
      case "category": {
        // Resolve categoryId to category name
        const catId = row.categoryId || value;
        const cat = categoriesList.find(
          (c) => (c._id || c.id) === catId
        );
        const catName = cat?.name || cat?.label || cat?.value || catId || "—";
        return (
          <span style={{ fontSize: "14px", color: "#1B2559" }}>
            {catName}
          </span>
        );
      }
      case "locations": {
        const locationNames = Array.isArray(row.locations)
          ? row.locations.map(loc => typeof loc === 'string' ? loc : (loc.name || loc.cityName || "Unknown"))
          : [];
        return (
          <span style={{ fontSize: "14px", color: "#1B2559" }}>
            {locationNames.join(", ") || "No locations"}
          </span>
        );
      }
      case "tiers": {
        const tierNames = Array.isArray(row.tiers)
          ? row.tiers.map(t => typeof t === 'string' ? t : (t.name || t.tierName || "Tier"))
          : [];
        return (
          <span style={{ fontSize: "13px", color: "#1B2559" }}>
            {tierNames.length > 0
              ? tierNames.map((name, i) => (
                  <span
                    key={i}
                    style={{
                      display: "inline-block",
                      background: "#f0f4ff",
                      color: "#1089cb",
                      borderRadius: "12px",
                      padding: "2px 10px",
                      fontSize: "12px",
                      fontWeight: 500,
                      marginRight: "4px",
                      marginBottom: "2px",
                    }}
                  >
                    {name}
                  </span>
                ))
              : <span style={{ color: "#a3aed0" }}>No tiers</span>
            }
          </span>
        );
      }
      case "isActive":
        return (
          <span className={value ? usersStyles.statusActive : usersStyles.statusInactive}>
            {value ? "Active" : "Inactive"}
          </span>
        );
      default:
        return value || "N/A";
    }
  };

  const columns = visibleKeys.map((key) => ({
    ...MASTER_COLUMN_CONFIGS[key],
    render: (row) => renderCell(row, key),
  }));

  // Actions column
  columns.push({
    header: "ACTIONS",
    key: "actions",
    render: (row) => (
      <div className={usersStyles.actionGroup}>
        <button
          className={usersStyles.deleteBtn}
          onClick={() => {
            const loc = row.locations?.[0];
            const locName = typeof loc === 'string' ? loc : (loc?.name || loc?.cityName || "");
            navigate(`/services/${findId(row)}`, { state: { initialLocation: locName } });
          }}
          title="Edit Details"
        >
          <Pencil size={20} color="#0E87C9" />
        </button>
        <button
          className={usersStyles.deleteBtn}
          onClick={() => {
            if (window.confirm(`Are you sure you want to ${row.isActive ? 'deactivate' : 'activate'} this service?`)) {
              statusMutation.mutate({ id: findId(row), currentStatus: row.isActive });
            }
          }}
          title={row.isActive ? "Deactivate" : "Activate"}
        >
          {row.isActive ? (
            <Trash2 size={20} color="#ee5d50" />
          ) : (
            <UserCheck size={20} color="#1089CB" />
          )}
        </button>
      </div>
    ),
  });

  // --- Render Detail (Removed for Navigation) ---
  /* if (view === "detail" && selectedService) {
    ...
  } */

  return (
    <div className={usersStyles.pageContainer}>
      {isLoading && (
        <Loader fullPage={true} text="Loading Services..." />
      )}

      <div className={usersStyles.header}>
        <h1 className={usersStyles.title}>Services</h1>

        <div className={usersStyles.actions}>
          <div className={usersStyles.searchWrapper}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={usersStyles.searchInput}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* --- FILTER --- */}
          <div className={usersStyles.columnManagerContainer}>
            <button className={usersStyles.secondaryBtn} onClick={() => {
              setTempFilters(appliedFilters);
              setShowFilters(!showFilters);
            }}>
              <Filter size={14} /> Filter
              {appliedFilters.category && <div className={usersStyles.activeFilterDot} />}
            </button>
            {showFilters && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'transparent' }}
                  onClick={() => setShowFilters(false)}
                />
                <div className={usersStyles.filterPopup}>
                  <div className={usersStyles.popupHeader}>
                    <span>Filter Services</span>
                    <X size={14} className={usersStyles.cursorPointer} onClick={() => setShowFilters(false)} />
                  </div>
                  <div className={usersStyles.popupBody}>
                    <div className={usersStyles.inputBox}>
                      <label>Category</label>
                      <select
                        style={{ width: '100%', height: '40px', padding: '8px', border: '1px solid #d1d9e6', borderRadius: '8px', fontSize: '13px', color: '#1B2559', background: '#fff' }}
                        value={tempFilters.category}
                        onChange={(e) => setTempFilters({ ...tempFilters, category: e.target.value })}
                      >
                        <option value="">All Categories</option>
                        {categoriesList.map(cat => (
                          <option key={cat._id} value={cat.label || cat.name || cat.value}>{cat.label || cat.name || cat.value}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className={usersStyles.popupFooter}>
                    <button className={usersStyles.resetBtn} onClick={() => {
                      const reset = { category: "" };
                      setTempFilters(reset);
                      setAppliedFilters(reset);
                      setShowFilters(false);
                    }}>Reset</button>
                    <button className={usersStyles.applyBtn} onClick={() => {
                      setAppliedFilters(tempFilters);
                      setShowFilters(false);
                    }}>Apply</button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={usersStyles.secondaryBtn} onClick={() => exportToCSV(displayServices, "services_export")}>
            <Download size={14} /> Export
          </button>

          {/* --- SETTINGS (Column Manager) --- */}
          <div className={usersStyles.columnManagerContainer}>
            <button className={usersStyles.secondaryBtn} onClick={() => setShowColManager(!showColManager)}>
              <Settings2 size={14} /> Settings
            </button>
            {showColManager && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'transparent' }}
                  onClick={() => setShowColManager(false)}
                />
                <div className={usersStyles.colDropdown}>
                  <div className={usersStyles.popupHeader}>
                    <span>Manage Columns</span>
                    <X size={14} className={usersStyles.cursorPointer} onClick={() => setShowColManager(false)} />
                  </div>
                  <div className={usersStyles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={usersStyles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() => {
                            setVisibleKeys(prev => {
                              const isVisible = prev.includes(key);
                              const newSet = isVisible ? prev.filter(k => k !== key) : [...prev, key];
                              // Maintain original order
                              return Object.keys(MASTER_COLUMN_CONFIGS).filter(k => newSet.includes(k));
                            });
                          }}
                        />
                        {MASTER_COLUMN_CONFIGS[key].header}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={usersStyles.secondaryBtn} onClick={() => navigate("/services/add")}>
            <Plus size={14} /> Add Service
          </button>
        </div>
      </div>

      <div className={usersStyles.card}>
        <div className={usersStyles.tabs}>
          {["All", "Active", "Inactive"].map((s) => (
            <button
              key={s}
              className={activeStatus === s ? usersStyles.tabActive : usersStyles.tab}
              onClick={() => {
                setActiveStatus(s);
                setPage(1);
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <div className={usersStyles.responsiveTable}>
          <Table columns={columns} data={displayServices} />
        </div>

        {/* Pagination Footer - Fixed Design */}
        {(services?.pagination?.totalResults > 10 || services?.totalResults > 10 || (services?.data?.length === 10)) && (
          <div className={usersStyles.footer}>
            <span className={usersStyles.entryText}>
              Showing <b>{displayServices.length}</b> services
            </span>
            <div className={usersStyles.pagination}>
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft size={20} />
              </button>
              <span className={usersStyles.pageInfo}>
                Page <b>{page}</b> of{" "}
                <b>{services?.pagination?.pages || 1}</b>
              </span>
              <button
                disabled={page >= (services?.pagination?.pages || 1)}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={selectedService ? "Edit Service" : "Add New Service"}
        >
          <ServiceForm
            initialData={selectedService}
            onClose={() => setIsModalOpen(false)}
          />
        </Modal>
      )}
    </div>
  );
};

export default ManageService;

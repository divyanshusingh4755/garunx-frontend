import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Pencil,
  Check,
  X,
  Loader2,
  MapPin,
  Layers,
  Image as ImageIcon,
  ChevronRight,
  Plus,
  Package,
  Search,
  Eye,
  CheckCircle2,
  Info,
  Settings2,
  Upload,
  DollarSign,
  PlusCircle,
  Building2,
  Trash2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchServiceDetail,
  updateService,
  fetchServices,
  updateSubservice,
  createSubservice,
  fetchSubservices,
  addSubserviceProducts,
  removeSubserviceProduct,
  updateSubserviceVariant,
  toggleServiceStatus,
  addServiceLocations,
  removeServiceLocation,
  addServiceTiers,
  removeServiceTier,
  bulkCreateServiceComponents,
  bulkUpdateServicePricing,
  fetchServiceComponentsByTier,
  fetchServicePricing,
} from "../../services/serviceServices";
import { fetchCategories } from "../../services/categoryServices";
import {
  fetchComponents,
  fetchSingleComponent,
  fetchComponentsByLocation,
  fetchComponentDetailsByLocation,
  createComponent,
  fetchComponentItems,
} from "../../services/productServices";
import {
  fetchLocations,
  uploadLocationImage,
} from "../../services/locationServices";
import { fetchTiers } from "../../services/tierServices";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import RichTextEditor from "../../components/UI/RichTextEditor";
import Table from "../../components/UI/Table/Table";
import styles from "./serviceDetail.module.css";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  const val =
    obj._id || obj.id || obj.variantId || obj.locationId || obj.tierId || obj;
  return typeof val === "object" ? val.$oid : val;
};

const resolveTierId = (t, allTiersList) => {
  const id = findId(t);
  if (!id) return null;

  // If it's already a valid hex ID, return it
  if (id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) return id;

  // Otherwise, try to find the actual tier object in allTiersList by name (case-insensitive)
  const normalizedId = String(id).toLowerCase();
  const found = allTiersList?.find(
    (at) =>
      (at.name || "").toLowerCase() === normalizedId ||
      (at.tierName || "").toLowerCase() === normalizedId ||
      (at.tierReference || "").toLowerCase() === normalizedId ||
      (at.tierReference || "").toLowerCase() ===
        normalizedId.replace(/\s+/g, "_"),
  );

  return findId(found) || id;
};

const ServiceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const routerLocation = useLocation();

  // --- 🛠️ STATE ---
  const [activeTab, setActiveTab] = useState("Service Details");
  const [selectedSubId, setSelectedSubId] = useState(null);
  const [selectedLocationName, setSelectedLocationName] = useState(
    routerLocation.state?.initialLocation || "",
  );
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // Modals
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isTierModalOpen, setIsTierModalOpen] = useState(false);
  const [isSubserviceModalOpen, setIsSubserviceModalOpen] = useState(false);
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [selectedLocIds, setSelectedLocIds] = useState([]);
  const [selectedTierIds, setSelectedTierIds] = useState([]);

  // Service Component Management
  const [isServiceComponentModalOpen, setIsServiceComponentModalOpen] =
    useState(false);
  const [serviceCompTierIds, setServiceCompTierIds] = useState([]);
  const [tempComponents, setTempComponents] = useState([]); // [{ componentId, name, isRequired, items: [], selectedBundleItems: [] }]
  const [selectedCompTierFilter, setSelectedCompTierFilter] = useState("");

  // Bundle Items for Mapping
  const [fetchedBundleItems, setFetchedBundleItems] = useState({}); // { componentId: [items] }

  const [isLocPricingDropdownOpen, setIsLocPricingDropdownOpen] =
    useState(false);
  const dropdownRef = useRef(null);

  // Search/Filters
  const [locationSearch, setLocationSearch] = useState("");
  const [componentSearch, setComponentSearch] = useState("");
  const [selectedPricingLocationId, setSelectedPricingLocationId] =
    useState(null);
  const [selectedPricingTierId, setSelectedPricingTierId] = useState(null);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [pricingCompId, setPricingCompId] = useState("");
  const [pricingCompPrice, setPricingCompPrice] = useState("");
  const [selectedPricingLocIds, setSelectedPricingLocIds] = useState([]);
  const [selectedPricingCompIds, setSelectedPricingCompIds] = useState([]);
  const [pricingData, setPricingData] = useState([]);
  const [localPrices, setLocalPrices] = useState({});

  // Subservice Creation
  const [newSubData, setNewSubData] = useState({
    name: "",
    description: "",
    image: "",
  });
  const [quickCompData, setQuickCompData] = useState({
    name: "",
    categoryId: "",
    description: "",
    imageUrl: "",
    isRemovable: true,
    isBundled: false,
    isActive: true,
  });

  // --- 📡 FETCH DATA ---
  const {
    data: service,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["serviceDetail", id, selectedLocationName],
    queryFn: () => fetchServiceDetail(id, selectedLocationName),
  });

  const serviceData = useMemo(() => service?.data || service || {}, [service]);

  // --- 📡 FETCH SUBSERVICES SEPARATELY ---
  const { data: subservicesRes } = useQuery({
    queryKey: ["subservices", id],
    queryFn: () => fetchSubservices({ serviceId: id }),
    enabled: !!id && activeTab === "Sub Service",
  });

  const { data: allTiersRes } = useQuery({
    queryKey: ["allTiersForSelection"],
    queryFn: fetchTiers,
    enabled: true,
  });
  const allTiersList = useMemo(
    () => allTiersRes?.data || allTiersRes || [],
    [allTiersRes],
  );

  const subServices = useMemo(() => {
    const list = subservicesRes?.data || subservicesRes || [];
    if (list.length > 0) return list;
    return serviceData.subServiceComponents || serviceData.subServices || [];
  }, [subservicesRes, serviceData]);

  // --- 📡 FETCH ALL SERVICE COMPONENTS AUTOMATICALLY ---
  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsLocPricingDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const {
    data: allMappingsRes,
    isLoading: isLoadingAllMappings,
    refetch: refetchMappings,
  } = useQuery({
    queryKey: [
      "serviceAllMappings",
      id,
      serviceData.tiers?.length,
      allTiersList?.length,
    ],
    queryFn: async () => {
      if (
        !serviceData.tiers ||
        serviceData.tiers.length === 0 ||
        !allTiersList ||
        allTiersList.length === 0
      )
        return [];

      const promises = serviceData.tiers.map((t) => {
        const tId = resolveTierId(t, allTiersList);
        return fetchServiceComponentsByTier(id, tId).catch(() => []);
      });

      const results = await Promise.all(promises);
      // Flatten results and add tier info to each component for display
      return results.flatMap((comps, idx) => {
        const tier = serviceData.tiers[idx];
        const tId = resolveTierId(tier, allTiersList);
        const compList = Array.isArray(comps)
          ? comps
          : comps?.data && Array.isArray(comps.data)
            ? comps.data
            : [];

        return compList.map((c) => ({
          ...c,
          tierId: tId, // Inject the tier ID for filtering
          tierName: tier.name || tier.tierName || "Tier",
        }));
      });
    },
    enabled:
      !!id &&
      serviceData.tiers?.length > 0 &&
      allTiersList?.length > 0 &&
      (activeTab === "Service Component" ||
        activeTab === "Pricing" ||
        activeTab === "Component Pricing"),
  });

  const allMappedComponents = useMemo(
    () => allMappingsRes || [],
    [allMappingsRes],
  );

  const { data: allLocationsRes } = useQuery({
    queryKey: ["allLocationsForSelection"],
    queryFn: fetchLocations,
    enabled: activeTab === "Location",
  });
  const allLocationsList = useMemo(
    () => allLocationsRes?.data || allLocationsRes || [],
    [allLocationsRes],
  );

  const { data: allComponentsRes } = useQuery({
    queryKey: ["allComponentsForMapping"],
    queryFn: () => fetchComponents({ limit: 1000 }),
    enabled: activeTab === "Service Component" || isServiceComponentModalOpen,
  });
  const allComponents = useMemo(() => {
    const list = allComponentsRes?.data || allComponentsRes || [];
    return Array.isArray(list) ? list : [];
  }, [allComponentsRes]);

  const { data: categoriesRes } = useQuery({
    queryKey: ["serviceCategories"],
    queryFn: () => fetchCategories({ type: "service", isActive: true }),
    enabled: activeTab === "Service Details",
  });
  const categoriesList = useMemo(
    () => categoriesRes?.data || categoriesRes || [],
    [categoriesRes],
  );

  // Pricing Tab Reset Logic
  useEffect(() => {
    if (activeTab === "Pricing" || activeTab === "Component Pricing") {
      // Logic for tab-specific initialization if needed
    }
  }, [activeTab]);

  // Pre-fill prices when Tier or Location changes
  useEffect(() => {
    if (selectedPricingTierId && selectedPricingLocIds.length > 0) {
      const existingPrices = {};
      const pricingList =
        serviceData.servicePricing || serviceData.pricing || [];

      const firstLocId = selectedPricingLocIds[0];
      pricingList.forEach((sp) => {
        const spTierId = findId(sp.tierId);
        const spLocId = findId(sp.locationId);

        if (spTierId === selectedPricingTierId && spLocId === firstLocId) {
          (sp.components || []).forEach((c) => {
            const cId = findId(c.componentId);
            existingPrices[cId] = c.price;
          });
        }
      });
      setLocalPrices(existingPrices);

      // Auto-select ONLY components that DON'T have a price yet
      // This helps the user focus on what's missing
      const allTierComps = allMappedComponents
        .filter((sc) => findId(sc.tierId) === selectedPricingTierId)
        .map((sc) => findId(sc.componentId));

      const missingPriceIds = allTierComps.filter((id) => !existingPrices[id]);
      setSelectedPricingCompIds(missingPriceIds);
    }
  }, [
    selectedPricingTierId,
    selectedPricingLocIds,
    serviceData.servicePricing,
    serviceData.pricing,
    allMappedComponents,
  ]);

  // --- 🚀 MUTATIONS ---
  const updateMutation = useMutation({
    mutationFn: (payload) => updateService(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
      setEditingField(null);
      toast.success("Service updated!");
    },
  });

  const createSubMutation = useMutation({
    mutationFn: (payload) =>
      createSubservice({ ...payload, serviceId: id, isActive: true }),
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
      queryClient.invalidateQueries(["subservices", id]);
      setIsSubserviceModalOpen(false);
      setNewSubData({ name: "", description: "", image: "" });
      toast.success("Sub-service created!");
    },
  });

  const addLocationsMutation = useMutation({
    mutationFn: (locationIds) => addServiceLocations(id, locationIds),
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
      setIsLocationModalOpen(false);
      setSelectedLocIds([]);
    },
  });

  const removeLocationMutation = useMutation({
    mutationFn: (locId) => removeServiceLocation(id, locId),
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
    },
  });

  const addTiersMutation = useMutation({
    mutationFn: (tierIds) => addServiceTiers(id, tierIds),
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
      setIsTierModalOpen(false);
      setSelectedTierIds([]);
    },
  });

  const removeTierMutation = useMutation({
    mutationFn: (tierId) => removeServiceTier(id, tierId),
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
    },
  });

  const bulkComponentMutation = useMutation({
    mutationFn: (payload) => {
      // Directly pass the payload to match the backend expectation
      console.log("📡 API CALL with:", payload);
      return bulkCreateServiceComponents(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
      setIsServiceComponentModalOpen(false);
      setTempComponents([]);
      setServiceCompTierIds([]);
    },
  });

  const pricingMutation = useMutation({
    mutationFn: bulkUpdateServicePricing,
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
      setIsPricingModalOpen(false);
      setPricingCompId(null);
      setPricingCompPrice("");
    },
  });

  // --- 🛠️ HANDLERS ---
  const handleUpdate = (key) => {
    if (!editValue) return toast.error("Required field");
    updateMutation.mutate({ [key]: editValue });
  };

  const handleToggleLocSelection = (locId) => {
    setSelectedLocIds((prev) =>
      prev.includes(locId) ? prev.filter((i) => i !== locId) : [...prev, locId],
    );
  };

  const handleToggleTierSelection = (tierId) => {
    setSelectedTierIds((prev) =>
      prev.includes(tierId)
        ? prev.filter((i) => i !== tierId)
        : [...prev, tierId],
    );
  };

  const handleMainImageUpload = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url;
      if (url) updateMutation.mutate({ [type]: url });
    } catch (err) {
      toast.error("Upload failed");
    }
  };

  const handleSubImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url;
      if (url) setNewSubData((prev) => ({ ...prev, image: url }));
    } catch (err) {
      toast.error("Upload failed");
    }
  };

  const handlePricingUpdate = async (subId, variantId, newPrice) => {
    try {
      await updateSubserviceVariant(id, subId, variantId, { price: newPrice });
      queryClient.invalidateQueries(["serviceDetail", id]);
    } catch (err) {
      toast.error("Failed to update price");
    }
  };
  const openPricingModal = (compId = "") => {
    setPricingCompId(compId);
    if (compId) {
      const existing = pricingData
        .flatMap((p) => p.components || [])
        .find((c) => findId(c.componentId) === compId);
      setPricingCompPrice(existing?.price?.toString() ?? "");
    } else {
      setPricingCompPrice("");
    }
    setIsPricingModalOpen(true);
  };

  if (isLoading) return <Loader fullPage={true} text="Loading Service..." />;
  if (isError)
    return (
      <div className={styles.container}>
        <h3>Error loading service details.</h3>
      </div>
    );

  return (
    <>
      <div className={styles.container}>
        <h2 className={styles.tableTitle}>{serviceData.name}</h2>

        {/* TAB NAVIGATION */}
        <div className={styles.tabNav}>
          {[
            "Service Details",
            "Location",
            "Tier",
            "Sub Service",
            "Service Component",
            "Component Pricing",
          ].map((tab) => (
            <span
              key={tab}
              className={activeTab === tab ? styles.activeTab : ""}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </span>
          ))}
        </div>

        <div className={styles.contentBody}>
          {/* 1. SERVICE DETAILS */}
          {activeTab === "Service Details" && (
            <div className={styles.detailsMainGrid}>
              <div className={styles.topInfoRow}>
                <div className={styles.detailRow}>
                  <label className={styles.fieldLabel}>NAME</label>
                  <div className={styles.valueWithIcon}>
                    {editingField === "name" ? (
                      <>
                        <input
                          className={styles.priceInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        />
                        <Check
                          size={18}
                          color="#1089cb"
                          style={{ cursor: "pointer" }}
                          onClick={() => handleUpdate("name")}
                        />
                        <X
                          size={18}
                          color="#747474"
                          style={{ cursor: "pointer" }}
                          onClick={() => setEditingField(null)}
                        />
                      </>
                    ) : (
                      <>
                        <div className={styles.descriptionValue}>
                          {serviceData.name}
                        </div>
                        <button
                          className={styles.editBtnGhost}
                          onClick={() => {
                            setEditingField("name");
                            setEditValue(serviceData.name);
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className={styles.detailRow}>
                  <label className={styles.fieldLabel}>CATEGORY</label>
                  <div className={styles.valueWithIcon}>
                    {editingField === "categoryId" ? (
                      <>
                        <select
                          className={styles.priceInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                        >
                          <option value="">Select Category</option>
                          {categoriesList.map((cat) => (
                            <option key={cat._id} value={cat._id}>
                              {cat.label || cat.name}
                            </option>
                          ))}
                        </select>
                        <Check
                          size={18}
                          color="#1089cb"
                          style={{ cursor: "pointer" }}
                          onClick={() => handleUpdate("categoryId")}
                        />
                        <X
                          size={18}
                          color="#747474"
                          style={{ cursor: "pointer" }}
                          onClick={() => setEditingField(null)}
                        />
                      </>
                    ) : (
                      <>
                        <div className={styles.descriptionValue}>
                          {categoriesList.find(
                            (c) => c._id === serviceData.categoryId,
                          )?.label ||
                            categoriesList.find(
                              (c) => c._id === serviceData.categoryId,
                            )?.name ||
                            serviceData.category ||
                            "Uncategorized"}
                        </div>
                        <button
                          className={styles.editBtnGhost}
                          onClick={() => {
                            setEditingField("categoryId");
                            setEditValue(serviceData.categoryId || "");
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className={styles.detailRow}>
                <label className={styles.fieldLabel}>SHORT DESCRIPTION</label>
                <div className={styles.valueWithIcon}>
                  {editingField === "shortDescription" ? (
                    <>
                      <textarea
                        className={styles.priceInput}
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        autoFocus
                        style={{
                          minHeight: "80px",
                          width: "100%",
                          padding: "10px",
                        }}
                      />
                      <Check
                        size={18}
                        color="#1089cb"
                        style={{ cursor: "pointer" }}
                        onClick={() => handleUpdate("shortDescription")}
                      />
                      <X
                        size={18}
                        color="#747474"
                        style={{ cursor: "pointer" }}
                        onClick={() => setEditingField(null)}
                      />
                    </>
                  ) : (
                    <>
                      <div className={styles.descriptionValue}>
                        {serviceData.shortDescription || "N/A"}
                      </div>
                      <button
                        className={styles.editBtnGhost}
                        onClick={() => {
                          setEditingField("shortDescription");
                          setEditValue(serviceData.shortDescription || "");
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className={styles.detailRow}>
                <label className={styles.fieldLabel}>FULL DESCRIPTION</label>
                <div className={styles.valueWithIcon}>
                  {editingField === "fullDescription" ? (
                    <div style={{ flex: 1, minWidth: "300px" }}>
                      <RichTextEditor
                        value={editValue}
                        onChange={(html) => setEditValue(html)}
                      />
                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          marginTop: "10px",
                        }}
                      >
                        <button
                          className={styles.addNewBtn}
                          style={{ padding: "5px 15px", fontSize: "12px" }}
                          onClick={() => handleUpdate("fullDescription")}
                        >
                          <Check size={14} /> Save
                        </button>
                        <button
                          className={styles.editBtnGhost}
                          onClick={() => setEditingField(null)}
                        >
                          <X size={14} /> Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div
                        className={styles.descriptionValue}
                        dangerouslySetInnerHTML={{
                          __html: serviceData.fullDescription || "N/A",
                        }}
                      />
                      <button
                        className={styles.editBtnGhost}
                        onClick={() => {
                          setEditingField("fullDescription");
                          setEditValue(serviceData.fullDescription || "");
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className={styles.mediaGallerySection}>
                <div className={styles.mediaItem}>
                  <label className={styles.fieldLabel}>THUMBNAIL IMAGE</label>
                  <div
                    className={styles.mediaFrame}
                    onClick={() => document.getElementById("thumbInp").click()}
                  >
                    <img
                      src={serviceData.thumbnailImage || "/placeholder.png"}
                      alt="Thumb"
                    />
                    <div className={styles.imageOverlayAction}>
                      <Upload size={24} /> <span>Upload</span>
                    </div>
                  </div>
                  <input
                    id="thumbInp"
                    type="file"
                    hidden
                    onChange={(e) => handleMainImageUpload(e, "thumbnailImage")}
                  />
                </div>
                <div className={styles.mediaItem}>
                  <label className={styles.fieldLabel}>BANNER IMAGE</label>
                  <div
                    className={styles.mediaFrame}
                    onClick={() => document.getElementById("bannerInp").click()}
                  >
                    <img
                      src={serviceData.bannerImage || "/placeholder.png"}
                      alt="Banner"
                    />
                    <div className={styles.imageOverlayAction}>
                      <Upload size={24} /> <span>Upload</span>
                    </div>
                  </div>
                  <input
                    id="bannerInp"
                    type="file"
                    hidden
                    onChange={(e) => handleMainImageUpload(e, "bannerImage")}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2. LOCATION */}
          {activeTab === "Location" && (
            <div className={styles.tableWrapper}>
              <div className={styles.subSectionHeader}>
                <h3 className={styles.subSectionTitle}>Locations</h3>
                <button
                  className={styles.addNewBtn}
                  onClick={() => setIsLocationModalOpen(true)}
                >
                  <PlusCircle size={16} /> Add Location
                </button>
              </div>
              <Table
                columns={[
                  {
                    header: "Location Name",
                    key: "name",
                    render: (loc) =>
                      typeof loc === "string" ? loc : loc.name || loc.cityName,
                  },
                  {
                    header: "Status",
                    key: "isActive",
                    render: () => (
                      <span style={{ color: "#000", fontWeight: 400 }}>
                        Active
                      </span>
                    ),
                  },
                  {
                    header: "Actions",
                    key: "actions",
                    render: (loc) => (
                      <button
                        className={styles.deleteBtnTable}
                        onClick={() => {
                          const locId = findId(loc) || loc.locationId;
                          if (
                            locId &&
                            window.confirm("Remove this location?")
                          ) {
                            removeLocationMutation.mutate(locId);
                          }
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    ),
                  },
                ]}
                data={serviceData.locations || []}
              />
            </div>
          )}

          {/* 3. TIER */}
          {activeTab === "Tier" && (
            <div className={styles.tableWrapper}>
              <div className={styles.subSectionHeader}>
                <h3 className={styles.subSectionTitle}>Service Tiers</h3>
                <button
                  className={styles.addNewBtn}
                  onClick={() => setIsTierModalOpen(true)}
                >
                  <PlusCircle size={16} /> Add Tier
                </button>
              </div>
              <Table
                columns={[
                  {
                    header: "Tier Name",
                    key: "name",
                    render: (t) => t.name || t.tierName,
                  },
                  {
                    header: "Type",
                    key: "type",
                    render: (t) => (
                      <span style={{ textTransform: "capitalize" }}>
                        {t.type || "Standard"}
                      </span>
                    ),
                  },
                  {
                    header: "Status",
                    key: "isActive",
                    render: () => (
                      <span style={{ color: "#000", fontWeight: 400 }}>
                        Active
                      </span>
                    ),
                  },
                  {
                    header: "Actions",
                    key: "actions",
                    render: (t) => (
                      <button
                        className={styles.deleteBtnTable}
                        onClick={() => {
                          const tierId = findId(t) || t.tierId;
                          if (tierId && window.confirm("Remove this tier?")) {
                            removeTierMutation.mutate(tierId);
                          }
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    ),
                  },
                ]}
                data={serviceData.tiers || []}
              />
            </div>
          )}

          {/* 4. SUB SERVICE */}
          {activeTab === "Sub Service" && (
            <div className={styles.tableWrapper}>
              <div className={styles.subSectionHeader}>
                <h3 className={styles.subSectionTitle}>Sub-services</h3>
                <button
                  className={styles.addNewBtn}
                  onClick={() => setIsSubserviceModalOpen(true)}
                >
                  <PlusCircle size={16} /> New Sub Service
                </button>
              </div>
              <Table
                columns={[
                  { header: "Name", key: "name", render: (ss) => ss.name },
                  {
                    header: "Description",
                    key: "description",
                    render: (ss) => {
                      const desc = ss.description || "N/A";
                      // Remove HTML tags for word count check
                      const plainText = desc.replace(/<[^>]*>/g, "");
                      const words = plainText.split(/\s+/);
                      if (words.length > 15) {
                        const truncated = words.slice(0, 15).join(" ") + "...";
                        return (
                          <div style={{ fontSize: "13px" }}>{truncated}</div>
                        );
                      }
                      return (
                        <div
                          style={{ fontSize: "13px" }}
                          dangerouslySetInnerHTML={{ __html: desc }}
                        />
                      );
                    },
                  },

                  {
                    header: "Actions",
                    key: "actions",
                    render: () => (
                      <Pencil
                        size={18}
                        color="#1089cb"
                        style={{ cursor: "pointer" }}
                      />
                    ),
                  },
                ]}
                data={subServices}
              />
            </div>
          )}

          {/* 5. SERVICE COMPONENT */}
          {activeTab === "Service Component" && (
            <div className={styles.tableWrapper}>
              <div className={styles.subSectionHeader}>
                <h3 className={styles.subSectionTitle}>Service Components</h3>

                <button
                  className={styles.addNewBtn}
                  onClick={() => {
                    setTempComponents([]);
                    setServiceCompTierIds([]);
                    setIsServiceComponentModalOpen(true);
                  }}
                >
                  <PlusCircle size={16} /> Map Component
                </button>
              </div>

              <Table
                loading={isLoadingAllMappings}
                columns={[
                  {
                    header: "Tier",
                    key: "tierName",
                    render: (c) => c.tierName,
                  },
                  { header: "Component", key: "name", render: (c) => c.name },
                  // {
                  //   header: "Mapped Items",
                  //   key: "items",
                  //   render: (c) => (
                  //     <div className={styles.mappedItemsList}>
                  //       {(c.items || []).map((it) => (
                  //         <span key={findId(it)} className={styles.itemTag}>
                  //           {it.name || it.label || "Item"}
                  //         </span>
                  //       ))}
                  //     </div>
                  //   ),
                  // },
                  {
                    header: "Actions",
                    key: "actions",
                    render: (c) => (
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          className={styles.editBtnGhost}
                          onClick={async () => {
                            const tId = resolveTierId(c.tierId, allTiersList);
                            setServiceCompTierIds([tId]);

                            try {
                              const existing =
                                await fetchServiceComponentsByTier(id, tId);
                              setTempComponents(
                                existing.map((e) => ({
                                  componentId: findId(e.componentId),
                                  name: e.name,
                                  isRequired: e.isRequired,
                                  items: (e.items || []).map((it) =>
                                    findId(it),
                                  ),
                                  selectedBundleItems: (e.items || []).map(
                                    (it) => findId(it),
                                  ),
                                })),
                              );
                              setIsServiceComponentModalOpen(true);
                            } catch (err) {
                              toast.error("Failed to load mapping data");
                            }
                          }}
                        >
                          <Pencil size={16} color="#1089cb" />
                        </button>
                      </div>
                    ),
                  },
                ]}
                data={allMappedComponents}
              />
            </div>
          )}

          {/* 6. COMPONENT PRICING */}
          {activeTab === "Component Pricing" && (
            <div className={styles.tableWrapper}>
              <div className={styles.subSectionHeader}>
                <h3 className={styles.subSectionTitle}>Component Pricing</h3>
                {selectedPricingTierId && selectedPricingLocIds.length > 0 && (
                  <button
                    className={styles.addNewBtn}
                    onClick={() => {
                      setSelectedPricingCompIds(
                        allMappedComponents
                          .filter(
                            (sc) =>
                              findId(sc.tierId) ===
                              findId(selectedPricingTierId),
                          )
                          .map((sc) => findId(sc.componentId))
                          .filter((cid) => !localPrices[cid]),
                      );
                      setIsPricingModalOpen(true);
                    }}
                  >
                    <PlusCircle size={16} /> Set Pricing
                  </button>
                )}
              </div>

              {/* Tier & Location Selectors */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                  gap: "24px",
                  marginBottom: "32px",
                  borderBottom: "1px solid #edf2f7",
                  paddingBottom: "24px",
                }}
              >
                {/* Tier Selector */}
                <div>
                  <label
                    className={styles.fieldLabel}
                    style={{
                      marginBottom: "8px",
                      fontSize: "12px",
                      color: "#718096",
                      display: "block",
                    }}
                  >
                    1. SELECT TIER
                  </label>
                  <select
                    className={styles.priceInput}
                    style={{
                      width: "100%",
                      height: "42px",
                      borderRadius: "10px",
                      fontSize: "14px",
                    }}
                    value={selectedPricingTierId || ""}
                    onChange={(e) => setSelectedPricingTierId(e.target.value)}
                  >
                    <option value="">Choose Tier...</option>
                    {(serviceData.tiers || []).map((t) => {
                      const actualTierId = resolveTierId(t, allTiersList);
                      return (
                        <option key={findId(t)} value={actualTierId}>
                          {t.name || t.tierName || "Tier"}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Location Multi-Select */}
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "8px",
                    }}
                  >
                    <label
                      className={styles.fieldLabel}
                      style={{
                        marginBottom: 0,
                        fontSize: "12px",
                        color: "#718096",
                      }}
                    >
                      2. SELECT LOCATIONS
                    </label>
                    <button
                      style={{
                        fontSize: "10px",
                        color: "#1089cb",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                      }}
                      onClick={() => {
                        if (
                          selectedPricingLocIds.length ===
                          (serviceData.locations || []).length
                        ) {
                          setSelectedPricingLocIds([]);
                        } else {
                          setSelectedPricingLocIds(
                            (serviceData.locations || []).map((l) => findId(l)),
                          );
                        }
                      }}
                    >
                      {selectedPricingLocIds.length ===
                      (serviceData.locations || []).length
                        ? "Deselect All"
                        : "Select All"}
                    </button>
                  </div>
                  <div style={{ position: "relative" }} ref={dropdownRef}>
                    <div
                      className={styles.priceInput}
                      style={{
                        width: "100%",
                        height: "auto",
                        minHeight: "42px",
                        borderRadius: "10px",
                        fontSize: "13px",
                        padding: "8px 12px",
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "4px",
                        cursor: "pointer",
                        background: "#fff",
                        border: isLocPricingDropdownOpen
                          ? "1px solid #1089cb"
                          : "1px solid #e2e8f0",
                      }}
                      onClick={() =>
                        setIsLocPricingDropdownOpen(!isLocPricingDropdownOpen)
                      }
                    >
                      {selectedPricingLocIds.length === 0 ? (
                        <span style={{ color: "#94a3b8" }}>
                          Select Locations...
                        </span>
                      ) : (
                        selectedPricingLocIds.map((locId) => {
                          const loc = serviceData.locations?.find(
                            (l) => findId(l) === locId,
                          );
                          return (
                            <span
                              key={locId}
                              style={{
                                background: "#f0fdf4",
                                color: "#05cd99",
                                padding: "2px 8px",
                                borderRadius: "4px",
                                fontSize: "11px",
                                border: "1px solid #bcf0da",
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
                              {loc?.name || loc?.cityName || "Loc"}
                              <X
                                size={10}
                                style={{ cursor: "pointer" }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedPricingLocIds((prev) =>
                                    prev.filter((p) => p !== locId),
                                  );
                                }}
                              />
                            </span>
                          );
                        })
                      )}
                    </div>
                    {isLocPricingDropdownOpen && (
                      <div
                        style={{
                          position: "absolute",
                          top: "100%",
                          left: 0,
                          right: 0,
                          background: "#fff",
                          boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                          borderRadius: "10px",
                          marginTop: "4px",
                          zIndex: 100,
                          maxHeight: "250px",
                          overflowY: "auto",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        <div
                          style={{
                            padding: "8px 12px",
                            borderBottom: "1px solid #f1f5f9",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            background: "#f8fafc",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#64748b",
                            }}
                          >
                            Select Multiple
                          </span>
                          <button
                            onClick={() => setIsLocPricingDropdownOpen(false)}
                            style={{
                              background: "#1089cb",
                              color: "#fff",
                              border: "none",
                              padding: "2px 8px",
                              borderRadius: "4px",
                              fontSize: "10px",
                              cursor: "pointer",
                            }}
                          >
                            Done
                          </button>
                        </div>
                        {serviceData.locations?.map((loc) => {
                          const locId = findId(loc);
                          const isSelected =
                            selectedPricingLocIds.includes(locId);
                          return (
                            <div
                              key={locId}
                              style={{
                                padding: "8px 12px",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                background: isSelected
                                  ? "#f8fafc"
                                  : "transparent",
                                fontSize: "13px",
                              }}
                              onClick={() => {
                                setSelectedPricingLocIds((prev) =>
                                  prev.includes(locId)
                                    ? prev.filter((p) => p !== locId)
                                    : [...prev, locId],
                                );
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                readOnly
                                style={{ cursor: "pointer" }}
                              />
                              <span>{loc.name || loc.cityName}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Pricing Table */}
              {selectedPricingTierId && selectedPricingLocIds.length > 0 ? (
                <>
                  <Table
                    loading={isLoadingAllMappings}
                    columns={[
                      {
                        header: "Component",
                        key: "name",
                        render: (sc) => (
                          <div>
                            <div style={{ fontWeight: 600, color: "#1e293b" }}>
                              {sc.name}
                            </div>
                            <div
                              style={{
                                display: "flex",
                                gap: "6px",
                                marginTop: "2px",
                                flexWrap: "wrap",
                              }}
                            >
                              {sc.isRequired && (
                                <span
                                  style={{
                                    fontSize: "9px",
                                    color: "#ef4444",
                                    background: "#fef2f2",
                                    padding: "1px 5px",
                                    borderRadius: "3px",
                                  }}
                                >
                                  Required
                                </span>
                              )}
                              {(sc.items || []).slice(0, 3).map((it) => (
                                <span
                                  key={findId(it)}
                                  className={styles.itemTag}
                                >
                                  {it.name || it.label || "Item"}
                                </span>
                              ))}
                              {(sc.items || []).length > 3 && (
                                <span
                                  style={{
                                    fontSize: "10px",
                                    color: "#94a3b8",
                                  }}
                                >
                                  +{(sc.items || []).length - 3} more
                                </span>
                              )}
                            </div>
                          </div>
                        ),
                      },
                      {
                        header: "Tier",
                        key: "tierName",
                        render: (sc) => sc.tierName || "—",
                      },
                      {
                        header: "Price (₹)",
                        key: "price",
                        render: (sc) => {
                          const scId = findId(sc.componentId);
                          const price = localPrices[scId];
                          return price ? (
                            <span
                              style={{
                                fontWeight: 700,
                                color: "#05cd99",
                                fontSize: "14px",
                              }}
                            >
                              ₹{price}
                            </span>
                          ) : (
                            <button
                              className={styles.editBtnGhost}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                fontSize: "12px",
                                color: "#1089cb",
                                border: "1px dashed #1089cb",
                                borderRadius: "6px",
                                padding: "3px 8px",
                                background: "transparent",
                                cursor: "pointer",
                              }}
                              onClick={() => {
                                setPricingCompId(scId);
                                setPricingCompPrice("");
                                setIsPricingModalOpen(true);
                              }}
                            >
                              <DollarSign size={13} />
                              Add Price
                            </button>
                          );
                        },
                      },
                      {
                        header: "Actions",
                        key: "actions",
                        render: (sc) => {
                          const scId = findId(sc.componentId);
                          const price = localPrices[scId];
                          return price ? (
                            <button
                              className={styles.editBtnGhost}
                              title="Edit Price"
                              onClick={() => {
                                setPricingCompId(scId);
                                setPricingCompPrice(price?.toString() || "");
                                setIsPricingModalOpen(true);
                              }}
                            >
                              <DollarSign size={16} color="#1089cb" />
                            </button>
                          ) : null;
                        },
                      },
                    ]}
                    data={allMappedComponents.filter(
                      (sc) =>
                        findId(sc.tierId) === findId(selectedPricingTierId),
                    )}
                  />

                  {allMappedComponents.filter(
                    (sc) => findId(sc.tierId) === findId(selectedPricingTierId),
                  ).length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        marginTop: "16px",
                      }}
                    >
                      <button
                        className={styles.addNewBtn}
                        onClick={() => {
                          // Build the pricing payload from localPrices
                          const compsWithPrices = Object.entries(localPrices)
                            .filter(([, price]) => price)
                            .map(([compId, price]) => ({
                              componentId: compId,
                              price: Number(price),
                            }));

                          if (compsWithPrices.length === 0) {
                            toast.error(
                              "Set prices for at least one component.",
                            );
                            return;
                          }

                          const payload = {
                            serviceId: id,
                            tierId: selectedPricingTierId,
                            locationIds: selectedPricingLocIds,
                            components: compsWithPrices,
                          };

                          console.log(
                            "💰 PRICING PAYLOAD:",
                            JSON.stringify(payload, null, 2),
                          );
                          pricingMutation.mutate(payload);
                        }}
                        disabled={pricingMutation.isPending}
                        style={{ minWidth: "160px" }}
                      >
                        {pricingMutation.isPending ? (
                          <Loader2 className="gx-spin" size={18} />
                        ) : (
                          <>
                            <Check size={16} /> Save All Prices
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className={styles.noDataState} style={{ height: "200px" }}>
                  <p>
                    Select a <strong>Tier</strong> and{" "}
                    <strong>Locations</strong> above to view and manage pricing.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Pricing Modal Popup */}
          {isPricingModalOpen && (
            <Modal
              isOpen={true}
              onClose={() => {
                setIsPricingModalOpen(false);
                setPricingCompId(null);
                setPricingCompPrice("");
              }}
              title={pricingCompId ? "Edit Component Price" : "Set Pricing"}
            >
              <div
                className={styles.modalContent}
                style={{ padding: "24px", minWidth: "400px" }}
              >
                {pricingCompId ? (
                  /* Single Component Price Edit */
                  <div>
                    <label
                      className={styles.fieldLabel}
                      style={{
                        marginBottom: "8px",
                        display: "block",
                        fontSize: "12px",
                        color: "#718096",
                      }}
                    >
                      COMPONENT
                    </label>
                    <div
                      style={{
                        padding: "10px 14px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                        marginBottom: "20px",
                        fontWeight: 600,
                        color: "#1e293b",
                      }}
                    >
                      {allMappedComponents.find(
                        (sc) => findId(sc.componentId) === pricingCompId,
                      )?.name || "Component"}
                    </div>

                    <label
                      className={styles.fieldLabel}
                      style={{
                        marginBottom: "8px",
                        display: "block",
                        fontSize: "12px",
                        color: "#718096",
                      }}
                    >
                      PRICE (₹)
                    </label>
                    <div style={{ position: "relative", marginBottom: "24px" }}>
                      <span
                        style={{
                          position: "absolute",
                          left: "14px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          color: "#94a3b8",
                          fontSize: "16px",
                          fontWeight: 600,
                        }}
                      >
                        ₹
                      </span>
                      <input
                        type="number"
                        className={styles.priceInput}
                        style={{
                          width: "100%",
                          paddingLeft: "32px",
                          height: "48px",
                          borderRadius: "10px",
                          fontSize: "16px",
                          fontWeight: 600,
                          border: "1px solid #e2e8f0",
                        }}
                        placeholder="0.00"
                        value={pricingCompPrice}
                        onChange={(e) => setPricingCompPrice(e.target.value)}
                        autoFocus
                      />
                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: "12px",
                        justifyContent: "flex-end",
                      }}
                    >
                      <button
                        className={styles.editBtnGhost}
                        onClick={() => {
                          setIsPricingModalOpen(false);
                          setPricingCompId(null);
                          setPricingCompPrice("");
                        }}
                        style={{
                          padding: "8px 20px",
                          borderRadius: "8px",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        className={styles.addNewBtn}
                        onClick={() => {
                          if (!pricingCompPrice) {
                            toast.error("Please enter a price.");
                            return;
                          }
                          setLocalPrices((prev) => ({
                            ...prev,
                            [pricingCompId]: pricingCompPrice,
                          }));
                          setIsPricingModalOpen(false);
                          setPricingCompId(null);
                          setPricingCompPrice("");
                          toast.success(
                            "Price updated! Click 'Save All Prices' to save.",
                          );
                        }}
                      >
                        <Check size={16} /> Apply Price
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Bulk Price Setting */
                  <div>
                    <p
                      style={{
                        fontSize: "13px",
                        color: "#64748b",
                        marginBottom: "20px",
                      }}
                    >
                      Set prices for components that don't have pricing yet.
                      Select components and enter prices below.
                    </p>
                    <div
                      style={{
                        maxHeight: "400px",
                        overflowY: "auto",
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                        marginBottom: "20px",
                      }}
                    >
                      {allMappedComponents
                        .filter(
                          (sc) =>
                            findId(sc.tierId) === findId(selectedPricingTierId),
                        )
                        .map((sc) => {
                          const scId = findId(sc.componentId);
                          const currentPrice = localPrices[scId] || "";
                          return (
                            <div
                              key={scId}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                padding: "12px 16px",
                                background: currentPrice
                                  ? "#f0fdf4"
                                  : "#f8fafc",
                                border: currentPrice
                                  ? "1px solid #bcf0da"
                                  : "1px solid #e2e8f0",
                                borderRadius: "10px",
                              }}
                            >
                              <div style={{ flex: 1 }}>
                                <div
                                  style={{
                                    fontWeight: 600,
                                    color: "#1e293b",
                                    fontSize: "13px",
                                  }}
                                >
                                  {sc.name}
                                </div>
                                {sc.isRequired && (
                                  <span
                                    style={{
                                      fontSize: "9px",
                                      color: "#ef4444",
                                      background: "#fef2f2",
                                      padding: "1px 5px",
                                      borderRadius: "3px",
                                    }}
                                  >
                                    Required
                                  </span>
                                )}
                              </div>
                              <div
                                style={{
                                  position: "relative",
                                  width: "130px",
                                }}
                              >
                                <span
                                  style={{
                                    position: "absolute",
                                    left: "10px",
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                    color: "#94a3b8",
                                    fontSize: "13px",
                                    fontWeight: 600,
                                  }}
                                >
                                  ₹
                                </span>
                                <input
                                  type="number"
                                  className={styles.priceInput}
                                  style={{
                                    paddingLeft: "24px",
                                    height: "36px",
                                    borderRadius: "8px",
                                    border: "1px solid #e2e8f0",
                                    fontSize: "14px",
                                    fontWeight: 600,
                                    width: "100%",
                                  }}
                                  placeholder="0.00"
                                  value={currentPrice}
                                  onChange={(e) =>
                                    setLocalPrices((prev) => ({
                                      ...prev,
                                      [scId]: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: "12px",
                        justifyContent: "flex-end",
                      }}
                    >
                      <button
                        className={styles.editBtnGhost}
                        onClick={() => {
                          setIsPricingModalOpen(false);
                        }}
                        style={{
                          padding: "8px 20px",
                          borderRadius: "8px",
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        className={styles.addNewBtn}
                        onClick={() => {
                          setIsPricingModalOpen(false);
                          toast.success(
                            "Prices applied! Click 'Save All Prices' to save to server.",
                          );
                        }}
                      >
                        <Check size={16} /> Apply Prices
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </Modal>
          )}

          {isLocationModalOpen && (
            <Modal
              isOpen={true}
              onClose={() => {
                setIsLocationModalOpen(false);
                setLocationSearch("");
              }}
              title="Add Locations"
            >
              <div
                className={styles.modalContent}
                style={{ padding: "20px", position: "relative" }}
              >
                <label
                  className={styles.fieldLabel}
                  style={{ marginBottom: "10px", display: "block" }}
                >
                  Select locations to add
                </label>

                {/* Custom Dropdown Trigger */}
                <div
                  ref={dropdownRef}
                  style={{ position: "relative", marginBottom: "20px" }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setIsLocPricingDropdownOpen(!isLocPricingDropdownOpen)
                    }
                    className={styles.priceInput}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      cursor: "pointer",
                      background: "#fff",
                      padding: "12px 15px",
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <span
                      style={{
                        color: selectedLocIds.length ? "#1b2559" : "#a3aed0",
                      }}
                    >
                      {selectedLocIds.length
                        ? `${selectedLocIds.length} Locations Selected`
                        : "Select Location..."}
                    </span>
                    <ChevronRight
                      size={18}
                      style={{
                        transform: isLocPricingDropdownOpen
                          ? "rotate(90deg)"
                          : "none",
                        transition: "transform 0.2s",
                      }}
                    />
                  </button>

                  {isLocPricingDropdownOpen && (
                    <div
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        right: 0,
                        zIndex: 1000,
                        background: "#fff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "12px",
                        boxShadow: "0 15px 35px rgba(0,0,0,0.15)",
                        marginTop: "5px",
                        padding: "10px",
                      }}
                    >
                      <div
                        style={{ position: "relative", marginBottom: "10px" }}
                      >
                        <Search
                          size={16}
                          style={{
                            position: "absolute",
                            left: "10px",
                            top: "50%",
                            transform: "translateY(-50%)",
                            color: "#a3aed0",
                          }}
                        />
                        <input
                          type="text"
                          placeholder="Search locations..."
                          style={{
                            width: "100%",
                            padding: "8px 10px 8px 35px",
                            borderRadius: "8px",
                            border: "1px solid #f1f5f9",
                            outline: "none",
                          }}
                          value={locationSearch}
                          onChange={(e) => setLocationSearch(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>

                      <div style={{ maxHeight: "200px", overflowY: "auto" }}>
                        {allLocationsList
                          .filter((loc) =>
                            (loc.name || loc.cityName || "")
                              .toLowerCase()
                              .includes(locationSearch.toLowerCase()),
                          )
                          .map((loc) => {
                            const locId = findId(loc);
                            const isAlreadyAdded = (
                              serviceData.locations || []
                            ).some(
                              (l) =>
                                findId(l) === locId || l.locationId === locId,
                            );
                            const isSelected = selectedLocIds.includes(locId);

                            return (
                              <div
                                key={locId}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isAlreadyAdded)
                                    handleToggleLocSelection(locId);
                                }}
                                style={{
                                  padding: "10px 12px",
                                  borderRadius: "6px",
                                  cursor: isAlreadyAdded
                                    ? "default"
                                    : "pointer",
                                  background: isSelected
                                    ? "#f0f9ff"
                                    : "transparent",
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  marginBottom: "2px",
                                  opacity: isAlreadyAdded ? 0.5 : 1,
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: "13px",
                                    color: isSelected ? "#1089cb" : "#1e293b",
                                    fontWeight: isSelected ? 600 : 400,
                                  }}
                                >
                                  {loc.name || loc.cityName}
                                </span>
                                {isSelected ? (
                                  <Check size={14} color="#1089cb" />
                                ) : (
                                  isAlreadyAdded && (
                                    <CheckCircle2 size={14} color="#05cd99" />
                                  )
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Selected Tags Display */}
                {selectedLocIds.length > 0 && (
                  <div
                    style={{
                      marginBottom: "20px",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "8px",
                    }}
                  >
                    {selectedLocIds.map((locId) => {
                      const loc = allLocationsList.find(
                        (l) => findId(l) === locId,
                      );
                      return (
                        <div
                          key={locId}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            background: "#f1f5f9",
                            padding: "4px 12px",
                            borderRadius: "20px",
                            fontSize: "12px",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          <span style={{ color: "#1e293b", fontWeight: 500 }}>
                            {loc?.name || loc?.cityName}
                          </span>
                          <X
                            size={14}
                            style={{ cursor: "pointer", color: "#64748b" }}
                            onClick={() => handleToggleLocSelection(locId)}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    gap: "12px",
                    borderTop: "1px solid #f1f5f9",
                    paddingTop: "15px",
                  }}
                >
                  <button
                    className={styles.backBtn}
                    style={{
                      padding: "10px 30px",
                      borderRadius: "10px",
                      minWidth: "120px",
                    }}
                    onClick={() => {
                      setIsLocationModalOpen(false);
                      setSelectedLocIds([]);
                      setLocationSearch("");
                      setIsLocPricingDropdownOpen(false);
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    className={styles.addNewBtn}
                    style={{
                      padding: "10px 30px",
                      borderRadius: "10px",
                      minWidth: "120px",
                    }}
                    onClick={() => {
                      // Merge existing locations with newly selected ones
                      const existingLocObjects = (
                        serviceData.locations || []
                      ).map((l) => ({
                        locationId: findId(l),
                        name: l?.name || l?.cityName || "Location",
                        isActive: true,
                      }));
                      const newLocObjects = selectedLocIds.map((locId) => {
                        const loc = allLocationsList.find(
                          (l) => findId(l) === locId,
                        );
                        return {
                          locationId: locId,
                          name: loc?.name || loc?.cityName || "Location",
                          isActive: true,
                        };
                      });
                      const mergedLocations = [
                        ...existingLocObjects,
                        ...newLocObjects.filter(
                          (nl) =>
                            !existingLocObjects.some(
                              (el) => el.locationId === nl.locationId,
                            ),
                        ),
                      ];
                      addLocationsMutation.mutate(mergedLocations);
                      setIsLocPricingDropdownOpen(false);
                    }}
                    disabled={
                      selectedLocIds.length === 0 ||
                      addLocationsMutation.isPending
                    }
                  >
                    {addLocationsMutation.isPending ? (
                      <Loader2 className="gx-spin" size={18} />
                    ) : (
                      `Add Location`
                    )}
                  </button>
                </div>
              </div>
            </Modal>
          )}

          {/* Tier Modal */}
          {isTierModalOpen && (
            <Modal
              isOpen={true}
              onClose={() => setIsTierModalOpen(false)}
              title="Select Tiers"
            >
              <div className={styles.modalContent}>
                {/* Search Box */}
                <div
                  className={styles.searchWrapper}
                  style={{ marginBottom: "20px" }}
                >
                  <div style={{ position: "relative" }}>
                    <Search
                      size={18}
                      style={{
                        position: "absolute",
                        left: "12px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "#a3aed0",
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Search tiers..."
                      className={styles.priceInput}
                      style={{
                        paddingLeft: "40px",
                        width: "100%",
                        borderRadius: "10px",
                      }}
                      value={componentSearch} // Reusing componentSearch or adding tierSearch
                      onChange={(e) => setComponentSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className={styles.selectionGrid}>
                  {allTiersList
                    .filter((tier) =>
                      (tier.name || tier.tierName || "")
                        .toLowerCase()
                        .includes(componentSearch.toLowerCase()),
                    )
                    .map((tier) => {
                      const tierId = findId(tier);
                      const isAlreadyAdded = (serviceData.tiers || []).some(
                        (t) => findId(t) === tierId || t.tierId === tierId,
                      );

                      return (
                        <div
                          key={tierId}
                          className={`${styles.selectionCard} ${selectedTierIds.includes(tierId) ? styles.selectionCardActive : ""}`}
                          onClick={() =>
                            !isAlreadyAdded && handleToggleTierSelection(tierId)
                          }
                          style={{
                            opacity: isAlreadyAdded ? 0.5 : 1,
                            cursor: isAlreadyAdded ? "default" : "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            className={styles.checkbox}
                            checked={
                              selectedTierIds.includes(tierId) || isAlreadyAdded
                            }
                            disabled={isAlreadyAdded}
                            readOnly
                          />
                          <span className={styles.itemLabel}>
                            {tier.name || tier.tierName}
                          </span>
                          {isAlreadyAdded && (
                            <CheckCircle2 size={16} color="#05cd99" />
                          )}
                        </div>
                      );
                    })}
                </div>

                <div className={styles.modalFooter}>
                  <button
                    className={styles.backBtn}
                    onClick={() => setIsTierModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className={styles.addNewBtn}
                    onClick={() => {
                      // Merge existing tiers with newly selected ones
                      const existingTierObjects = (serviceData.tiers || []).map(
                        (t) => ({
                          tierId: findId(t),
                          name: t?.name || t?.tierName || "Tier",
                          isActive: true,
                        }),
                      );
                      const newTierObjects = selectedTierIds.map((tId) => {
                        const tier = allTiersList.find(
                          (at) => findId(at) === tId,
                        );
                        return {
                          tierId: tId,
                          name: tier?.name || tier?.tierName || "Tier",
                          isActive: true,
                        };
                      });
                      const mergedTiers = [
                        ...existingTierObjects,
                        ...newTierObjects.filter(
                          (nt) =>
                            !existingTierObjects.some(
                              (et) => et.tierId === nt.tierId,
                            ),
                        ),
                      ];
                      addTiersMutation.mutate(mergedTiers);
                    }}
                    disabled={
                      selectedTierIds.length === 0 || addTiersMutation.isPending
                    }
                  >
                    {addTiersMutation.isPending ? (
                      <Loader2 className="gx-spin" size={18} />
                    ) : (
                      `Add Tiers`
                    )}
                  </button>
                </div>
              </div>
            </Modal>
          )}

          {/* Subservice Modal */}
          {isSubserviceModalOpen && (
            <Modal
              isOpen={true}
              onClose={() => setIsSubserviceModalOpen(false)}
              title="CREATE SUB-SERVICE"
            >
              <div className={styles.modalContent}>
                <div className={styles.detailRow}>
                  <label className={styles.fieldLabel}>
                    SUB-SERVICE NAME *
                  </label>
                  <input
                    className={styles.priceInput}
                    style={{ width: "100%" }}
                    value={newSubData.name}
                    onChange={(e) =>
                      setNewSubData({ ...newSubData, name: e.target.value })
                    }
                    placeholder="e.g. Standard Ritual"
                  />
                </div>

                <div className={styles.detailRow}>
                  <label className={styles.fieldLabel}>IMAGE *</label>
                  <div className={styles.uploadContainer}>
                    <label className={styles.uploadStrip}>
                      <Plus size={24} />
                      <span>
                        {newSubData.image ? "Change Image" : "Upload Image"}
                      </span>
                      <input
                        type="file"
                        hidden
                        onChange={handleSubImageUpload}
                      />
                    </label>
                    {newSubData.image && (
                      <div className={styles.previewBox}>
                        <img src={newSubData.image} alt="Sub Preview" />
                        <button
                          type="button"
                          className={styles.removeImg}
                          onClick={() =>
                            setNewSubData({ ...newSubData, image: "" })
                          }
                        >
                          <X size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className={styles.detailRow}>
                  <label className={styles.fieldLabel}>DESCRIPTION</label>
                  <RichTextEditor
                    value={newSubData.description}
                    onChange={(html) =>
                      setNewSubData({ ...newSubData, description: html })
                    }
                  />
                </div>

                <div className={styles.modalFooter}>
                  <button
                    className={styles.backBtn}
                    onClick={() => setIsSubserviceModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className={styles.addNewBtn}
                    onClick={() => createSubMutation.mutate(newSubData)}
                    disabled={
                      !newSubData.name ||
                      !newSubData.image ||
                      createSubMutation.isPending
                    }
                  >
                    {createSubMutation.isPending ? (
                      <Loader2 className="gx-spin" size={18} />
                    ) : (
                      "Create Sub-service"
                    )}
                  </button>
                </div>
              </div>
            </Modal>
          )}

          {/* Service Component Modal */}
          {isServiceComponentModalOpen && (
            <Modal
              isOpen={true}
              onClose={() => setIsServiceComponentModalOpen(false)}
              title="MAP SERVICE COMPONENTS"
            >
              <div
                className={styles.modalContent}
                style={{ maxWidth: "950px" }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "20px",
                    marginBottom: "24px",
                    background: "#f4f7fe",
                    padding: "16px",
                    borderRadius: "12px",
                  }}
                >
                  <div>
                    <label className={styles.fieldLabel}>SELECT TIER *</label>
                    <select
                      className={styles.priceInput}
                      style={{ width: "100%" }}
                      value={serviceCompTierIds[0] || ""}
                      onChange={async (e) => {
                        const tId = e.target.value;
                        setServiceCompTierIds([tId]);
                        if (tId) {
                          try {
                            const existing = await fetchServiceComponentsByTier(
                              id,
                              tId,
                            );
                            if (existing && existing.length > 0) {
                              setTempComponents(
                                existing.map((e) => ({
                                  componentId: findId(e.componentId),
                                  name: e.name,
                                  isRequired: e.isRequired,
                                  items: (e.items || []).map((it) =>
                                    findId(it),
                                  ),
                                  selectedBundleItems: (e.items || []).map(
                                    (it) => findId(it),
                                  ), // Since we merged them in payload, we restore them here
                                })),
                              );
                            } else {
                              setTempComponents([
                                {
                                  componentId: "",
                                  name: "",
                                  isRequired: true,
                                  items: [],
                                  selectedBundleItems: [],
                                },
                              ]);
                            }
                          } catch (err) {
                            console.error(
                              "Failed to fetch existing mappings:",
                              err,
                            );
                            setTempComponents([
                              {
                                componentId: "",
                                name: "",
                                isRequired: true,
                                items: [],
                                selectedBundleItems: [],
                              },
                            ]);
                          }
                        } else {
                          setTempComponents([]);
                        }
                      }}
                    >
                      <option value="">Choose Tier...</option>
                      {serviceData.tiers?.map((t) => {
                        const tId = findId(t);
                        const actualId = resolveTierId(t, allTiersList);
                        return (
                          <option key={tId} value={actualId}>
                            {t.name || t.tierName || t}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div style={{ display: "flex", alignItems: "flex-end" }}>
                    <button
                      className={styles.addNewBtn}
                      style={{
                        background: "#1089cb",
                        color: "#fff",
                        border: "none",
                        padding: "6px 12px",
                        fontSize: "12px",
                      }}
                      onClick={() =>
                        setTempComponents([
                          ...tempComponents,
                          {
                            componentId: "",
                            name: "",
                            isRequired: true,
                            items: [],
                            selectedBundleItems: [],
                          },
                        ])
                      }
                    >
                      <Plus size={14} /> Add Another Component
                    </button>
                  </div>
                </div>

                {/* Inner helper to fetch bundle items */}
                {tempComponents.map((comp, idx) => {
                  if (
                    comp.componentId &&
                    !fetchedBundleItems[comp.componentId]
                  ) {
                    const fullComp = allComponents.find(
                      (c) => findId(c) === comp.componentId,
                    );
                    if (fullComp?.isBundled) {
                      fetchComponentItems(comp.componentId).then((items) => {
                        setFetchedBundleItems((prev) => ({
                          ...prev,
                          [comp.componentId]: items,
                        }));
                      });
                    }
                  }
                  return null;
                })}

                <div
                  className={styles.componentList}
                  style={{
                    maxHeight: "55vh",
                    overflowY: "auto",
                    paddingRight: "8px",
                  }}
                >
                  {tempComponents.map((comp, idx) => (
                    <div
                      key={idx}
                      className={styles.componentFormCard}
                      style={{
                        border: "1px solid #e2e8f0",
                        padding: "20px",
                        borderRadius: "12px",
                        marginBottom: "20px",
                        background: "#fff",
                        boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          gap: "16px",
                          alignItems: "flex-start",
                          marginBottom: "16px",
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <label className={styles.fieldLabel}>
                            Select Component
                          </label>
                          <select
                            className={styles.priceInput}
                            style={{ width: "100%" }}
                            value={comp.componentId}
                            onChange={(e) => {
                              const selected = allComponents.find(
                                (c) => findId(c) === e.target.value,
                              );
                              const newComps = [...tempComponents];
                              newComps[idx] = {
                                ...newComps[idx],
                                componentId: e.target.value,
                                name: selected?.name || "",
                                items: [],
                              };
                              setTempComponents(newComps);
                            }}
                          >
                            <option value="">Choose...</option>
                            {allComponents.map((c) => (
                              <option key={findId(c)} value={findId(c)}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div style={{ width: "220px" }}>
                          <label className={styles.fieldLabel}>
                            Display Name
                          </label>
                          <input
                            className={styles.priceInput}
                            style={{ width: "100%" }}
                            value={comp.name}
                            onChange={(e) => {
                              const newComps = [...tempComponents];
                              newComps[idx].name = e.target.value;
                              setTempComponents(newComps);
                            }}
                          />
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            marginTop: "30px",
                          }}
                        >
                          <input
                            type="checkbox"
                            id={`req-${idx}`}
                            checked={comp.isRequired}
                            onChange={(e) => {
                              const newComps = [...tempComponents];
                              newComps[idx].isRequired = e.target.checked;
                              setTempComponents(newComps);
                            }}
                          />
                          <label
                            htmlFor={`req-${idx}`}
                            style={{
                              fontSize: "13px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Is Required
                          </label>
                        </div>
                        <button
                          className={styles.editBtnGhost}
                          style={{ marginTop: "28px", color: "#ee5d50" }}
                          onClick={() => {
                            setTempComponents(
                              tempComponents.filter((_, i) => i !== idx),
                            );
                          }}
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>

                      {/* Removed the manual items/variants selection for non-bundled products as per user request */}

                      {/* Bundle Items UI - Only for products marked as isBundled */}
                      {comp.componentId &&
                        allComponents.find(
                          (c) => findId(c) === comp.componentId,
                        )?.isBundled && (
                          <div
                            style={{
                              marginTop: "12px",
                              background: "#fff",
                              padding: "12px",
                              borderRadius: "8px",
                              border: "1px solid #e2e8f0",
                            }}
                          >
                            <label
                              className={styles.fieldLabel}
                              style={{ color: "#1089cb", fontSize: "12px" }}
                            >
                              BUNDLE ITEMS (Select to include)
                            </label>
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: "8px",
                                marginTop: "8px",
                              }}
                            >
                              {(fetchedBundleItems[comp.componentId] || []).map(
                                (item) => {
                                  const itemId = findId(item);
                                  const isItemSelected = (
                                    comp.selectedBundleItems || []
                                  ).includes(itemId);
                                  return (
                                    <div
                                      key={itemId}
                                      onClick={() => {
                                        const newComps = [...tempComponents];
                                        const current =
                                          newComps[idx].selectedBundleItems ||
                                          [];
                                        newComps[idx].selectedBundleItems =
                                          isItemSelected
                                            ? current.filter(
                                                (id) => id !== itemId,
                                              )
                                            : [...current, itemId];
                                        setTempComponents(newComps);
                                      }}
                                      style={{
                                        padding: "6px 12px",
                                        borderRadius: "20px",
                                        fontSize: "12px",
                                        cursor: "pointer",
                                        background: isItemSelected
                                          ? "#1089cb"
                                          : "#f1f5f9",
                                        color: isItemSelected
                                          ? "#fff"
                                          : "#475569",
                                        border: "1px solid",
                                        borderColor: isItemSelected
                                          ? "#1089cb"
                                          : "#cbd5e1",
                                        transition: "all 0.2s",
                                      }}
                                    >
                                      {item.name}{" "}
                                      {item.price > 0 && `(₹${item.price})`}
                                    </div>
                                  );
                                },
                              )}
                              {!(
                                fetchedBundleItems[comp.componentId]?.length > 0
                              ) && (
                                <p
                                  style={{ fontSize: "11px", color: "#a3aed0" }}
                                >
                                  Fetching bundle items...
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                    </div>
                  ))}
                </div>

                <div className={styles.modalFooter}>
                  <button
                    className={styles.backBtn}
                    onClick={() => setIsServiceComponentModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className={styles.addNewBtn}
                    onClick={() => {
                      if (!serviceCompTierIds[0]) {
                        toast.error("Please select a Tier first.");
                        return;
                      }
                      const validComponents = tempComponents.filter(
                        (c) => c.componentId,
                      );
                      if (validComponents.length === 0) {
                        toast.error("Please add at least one component.");
                        return;
                      }

                      const resolvedTierId = resolveTierId(
                        serviceCompTierIds[0],
                        allTiersList,
                      );

                      const finalBody = {
                        serviceId: id,
                        tierId: String(resolvedTierId),
                        components: validComponents.map((c) => {
                          const isBundled = allComponents.find(
                            (ac) => findId(ac) === c.componentId,
                          )?.isBundled;

                          // Merge standard items and bundle sub-items into a single array
                          const combinedItems = [
                            ...(c.items || [])
                              .filter((i) => i)
                              .map((itemId) => String(findId(itemId))),
                            ...(c.selectedBundleItems || []).map((itemId) =>
                              String(itemId),
                            ),
                          ];

                          return {
                            componentId: String(c.componentId),
                            name: String(c.name || "Component"),
                            isRequired: Boolean(c.isRequired),
                            items: [...new Set(combinedItems)], // Ensure unique IDs
                          };
                        }),
                      };

                      console.log(
                        "🚀 FINAL PAYLOAD:",
                        JSON.stringify(finalBody, null, 2),
                      );
                      bulkComponentMutation.mutate(finalBody);
                    }}
                    disabled={bulkComponentMutation.isPending}
                  >
                    {bulkComponentMutation.isPending ? (
                      <Loader2 className="gx-spin" size={18} />
                    ) : (
                      "Save Mappings"
                    )}
                  </button>
                </div>
              </div>
            </Modal>
          )}
        </div>
      </div>
    </>
  );
};

export default ServiceDetail;

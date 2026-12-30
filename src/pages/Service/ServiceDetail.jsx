import { usePermission } from "../../hooks/usePermission";
import PermissionGuard from "../../components/RBAC/PermissionGuard";
import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useParams, useLocation } from "react-router-dom";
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
  UserCheck,
  Stethoscope,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchServiceDetail,
  updateService,
  updateSubserviceGlobal,
  deleteSubserviceGlobal,
  createSubservice,
  fetchSubservices,
  addServiceLocations,
  removeServiceLocation,
  addServiceTiers,
  removeServiceTier,
  bulkCreateServiceComponents,
  bulkUpdateServicePricing,
  fetchServiceComponentsByTier,
  fetchServicePricing,
  fetchServiceFullPricing,
  updateServiceStatusAPI,
} from "../../services/serviceServices";
import { fetchCategories } from "../../services/categoryServices";
import { fetchComponents, fetchComponentItems } from "../../services/productServices";
import {
  fetchAllLocationsForSelection,
  uploadLocationImage,
} from "../../services/locationServices";
import { fetchAllTiersForSelection } from "../../services/tierServices";
import {
  matchesLocationSearch,
  matchesTierSearch,
  formatLocationOption,
} from "../catalogueSelection.mjs";
import { fetchAllTaxes } from "../../services/taxServices";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import RichTextEditor from "../../components/UI/RichTextEditor";
import Table from "../../components/UI/Table/Table";
import styles from "./serviceDetail.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;

  // For ComponentItem mappings, the actual item ID is in productId or itemId.
  // We must prioritize these over the mapping object's _id.
  const val =
    obj.product?._id ||
    obj.product ||
    obj.item?._id ||
    obj.item ||
    obj.productId?._id ||
    obj.productId ||
    obj.itemId?._id ||
    obj.itemId ||
    obj.componentItemId ||
    obj._id ||
    obj.id ||
    obj.variantId ||
    obj.locationId ||
    obj.tierId ||
    obj;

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
      (at.tierReference || "").toLowerCase() === normalizedId.replace(/\s+/g, "_"),
  );

  return findId(found) || id;
};

const ServiceDetail = () => {
  const { canAccess } = usePermission();
  const { id } = useParams();
  const queryClient = useQueryClient();
  const routerLocation = useLocation();

  // --- 🛠️ STATE ---
  const [activeTab, setActiveTab] = useState("Service Details");
  const [selectedSubId, setSelectedSubId] = useState(null);
  const [selectedLocationName] = useState(routerLocation.state?.initialLocation || "");
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // Modals
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isTierModalOpen, setIsTierModalOpen] = useState(false);
  const [isSubserviceModalOpen, setIsSubserviceModalOpen] = useState(false);
  const [selectedLocIds, setSelectedLocIds] = useState([]);
  const [selectedTierIds, setSelectedTierIds] = useState([]);

  // Service Component Management
  const [isServiceComponentModalOpen, setIsServiceComponentModalOpen] = useState(false);
  const [serviceCompTierIds, setServiceCompTierIds] = useState([]);
  const [tempComponents, setTempComponents] = useState([]); // [{ componentId, name, isRequired, items: [], selectedBundleItems: [] }]
  const [existingServiceComponents, setExistingServiceComponents] = useState([]);

  // Bundle Items for Mapping
  const [fetchedBundleItems, setFetchedBundleItems] = useState({}); // { componentId: [items] }

  const [isLocPricingDropdownOpen, setIsLocPricingDropdownOpen] = useState(false);
  const [isModalLocDropdownOpen, setIsModalLocDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const modalDropdownRef = useRef(null);

  const [isTierDropdownOpen, setIsTierDropdownOpen] = useState(false);
  const tierDropdownRef = useRef(null);
  const {
    search: tierSearch,
    debouncedSearch: appliedTierSearch,
    setSearch: setTierSearch,
    submitSearch: submitTierSearch,
    clearSearch: clearTierSearch,
  } = useDebouncedSearch({
    delay: 400,
  });

  // Search/Filters
  const {
    search: locationSearch,
    debouncedSearch: appliedLocationSearch,
    setSearch: setLocationSearch,
    submitSearch: submitLocationSearch,
    clearSearch: clearLocationSearch,
  } = useDebouncedSearch({
    delay: 400,
  });
  const [selectedPricingTierId, setSelectedPricingTierId] = useState(null);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [selectedPricingLocIds, setSelectedPricingLocIds] = useState([]);
  const [bulkPrices, setBulkPrices] = useState({});
  const [bulkTaxProfiles, setBulkTaxProfiles] = useState({});
  const [bulkTaxModes, setBulkTaxModes] = useState({});
  const [isSavingBulkPrices, setIsSavingBulkPrices] = useState(false);

  // Single cell edit state
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [singleTierId, setSingleTierId] = useState("");
  const [singleCompId, setSingleCompId] = useState("");
  const [singleLocId, setSingleLocId] = useState("");
  const [singlePrice, setSinglePrice] = useState("");
  const [singleTaxProfileId, setSingleTaxProfileId] = useState("");
  const [singleTaxPriceMode, setSingleTaxPriceMode] = useState("EXCLUSIVE");

  // Diagnosis
  const [isDiagnosticsLoading, setIsDiagnosticsLoading] = useState(false);

  // Subservice Creation
  const [newSubData, setNewSubData] = useState({
    name: "",
    description: "",
  });

  // --- 📡 FETCH DATA ---
  const {
    data: service,
    isLoading,
    isFetching: isFetchingService,
    isError,
  } = useQuery({
    queryKey: ["serviceDetail", id, selectedLocationName],
    queryFn: () => fetchServiceDetail(id, selectedLocationName),
  });

  const serviceData = useMemo(() => service?.data || service || {}, [service]);

  // --- 🪄 AUTO-ACTIVATION EFFECT ---
  React.useEffect(() => {
    if (serviceData && serviceData.isActive === false) {
      // Run diagnosis in background whenever service data updates
      fetchServiceFullPricing(id)
        .then((data) => {
          const serviceObj = data?.service || {};
          if (!serviceObj.isActive) {
            const reasons = [];
            if (!serviceObj.name) reasons.push("Name missing");
            if (
              !serviceObj.description &&
              !serviceObj.fullDescription &&
              !serviceObj.shortDescription
            )
              reasons.push("Description missing");
            if (!serviceObj.thumbnailImage) reasons.push("Thumbnail missing");
            if (!data.tiers || data.tiers.length === 0) reasons.push("No Tiers");
            if (!data.locations || data.locations.length === 0) reasons.push("No Locations");
            if (!data.components || Object.keys(data.components || {}).length === 0)
              reasons.push("No Components mapped");

            if (reasons.length === 0) {
              updateServiceStatusAPI(id, { isActive: true, confirmed: true }, true)
                .then(() => {
                  queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
                  toast.success(
                    `Service "${serviceObj.name}" is now fully configured and AUTO-ACTIVATED! 🚀`,
                    { duration: 5000, icon: "✨" },
                  );
                })
                .catch(console.error);
            }
          }
        })
        .catch(console.error);
    }
  }, [serviceData, id, queryClient]);

  // --- 📡 FETCH FULL PRICING DATA ---
  const { data: fullPricingRes, isFetching: isFetchingFullPricing } = useQuery({
    queryKey: ["serviceFullPricing", id],
    queryFn: () => fetchServiceFullPricing(id),
    enabled: !!id && activeTab === "Component Pricing",
  });
  const fullServiceData = useMemo(
    () => fullPricingRes?.data || fullPricingRes || {},
    [fullPricingRes],
  );

  // --- 📡 FETCH SUBSERVICES SEPARATELY ---
  const { data: subservicesRes, isFetching: isFetchingSubservices } = useQuery({
    queryKey: ["subservices", id],
    queryFn: () => fetchSubservices({ serviceId: id }),
    enabled: !!id && activeTab === "Sub Service",
  });

  const {
    data: allTiersRes,
    isFetching: isFetchingTiers,
    isError: isTiersError,
    refetch: refetchTiers,
  } = useQuery({
    queryKey: ["tiers", "selection"],

    queryFn: fetchAllTiersForSelection,

    staleTime: 60 * 1000,
  });
  const allTiersList = useMemo(() => allTiersRes?.data || allTiersRes || [], [allTiersRes]);

  const { data: taxesRes } = useQuery({
    queryKey: ["taxes"],
    queryFn: fetchAllTaxes,
    enabled: true,
  });
  const taxesList = useMemo(() => taxesRes?.data || taxesRes || [], [taxesRes]);

  const defaultTaxProfileId = useMemo(() => {
    return taxesList && taxesList.length > 0 ? findId(taxesList[0]) : "";
  }, [taxesList]);

  const pricingTierId = selectedPricingTierId || "";
  const pricingLocId = selectedPricingLocIds.length > 0 ? selectedPricingLocIds[0] : "";

  const { isFetching: isFetchingResolvedPricing } = useQuery({
    queryKey: ["servicePricingResolve", id, pricingTierId, pricingLocId],
    queryFn: () => fetchServicePricing(id, pricingTierId, pricingLocId),
    enabled: !!id && !!pricingTierId && !!pricingLocId && activeTab === "Component Pricing",
  });

  useEffect(() => {
    if (activeTab === "Component Pricing") {
      // Intentionally removed auto-select logic so that all prices can be shown by default.
    }
  }, [
    activeTab,
    serviceData.tiers,
    serviceData.locations,
    allTiersList,
    selectedPricingTierId,
    selectedPricingLocIds,
  ]);

  const subServices = useMemo(() => {
    const list = subservicesRes?.data || subservicesRes || [];
    if (list.length > 0) return list;
    return serviceData.subServiceComponents || serviceData.subServices || [];
  }, [subservicesRes, serviceData]);

  // --- 📡 FETCH ALL SERVICE COMPONENTS AUTOMATICALLY ---
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsLocPricingDropdownOpen(false);
      }
      if (tierDropdownRef.current && !tierDropdownRef.current.contains(e.target)) {
        setIsTierDropdownOpen(false);
      }
      if (modalDropdownRef.current && !modalDropdownRef.current.contains(e.target)) {
        setIsModalLocDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const { data: allMappingsRes, isFetching: isFetchingAllMappings } = useQuery({
    queryKey: ["serviceAllMappings", id, serviceData.tiers?.length, allTiersList?.length],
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

  const allMappedComponents = useMemo(() => allMappingsRes || [], [allMappingsRes]);

  const {
    data: allLocationsRes,
    isFetching: isFetchingLocations,
    isError: isLocationsError,
    refetch: refetchLocations,
  } = useQuery({
    queryKey: ["locations", "selection"],

    queryFn: fetchAllLocationsForSelection,

    staleTime: 60 * 1000,
  });
  const allLocationsList = useMemo(
    () => allLocationsRes?.data || allLocationsRes || [],
    [allLocationsRes],
  );

  const filteredLocationOptions = useMemo(
    () => allLocationsList.filter((loc) => matchesLocationSearch(loc, appliedLocationSearch)),

    [allLocationsList, appliedLocationSearch],
  );

  const filteredTierOptions = useMemo(
    () => allTiersList.filter((tier) => matchesTierSearch(tier, appliedTierSearch)),

    [allTiersList, appliedTierSearch],
  );

  const { data: allComponentsRes } = useQuery({
    queryKey: ["allComponentsForMapping"],
    queryFn: () => fetchComponents(),
    enabled: activeTab === "Service Component" || isServiceComponentModalOpen,
  });
  const allComponents = useMemo(() => {
    const res = allComponentsRes;
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.data)) return res.data.data;
    if (Array.isArray(res?.components)) return res.components;
    if (Array.isArray(res?.data?.components)) return res.data.components;
    return [];
  }, [allComponentsRes]);

  const { data: categoriesRes } = useQuery({
    queryKey: ["serviceCategories"],
    queryFn: () => fetchCategories({ type: "service", isActive: true }),
    enabled: activeTab === "Service Details",
  });
  const categoriesList = useMemo(() => categoriesRes?.data || categoriesRes || [], [categoriesRes]);

  // --- 🚀 MUTATIONS ---
  const updateMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("service.update")) throw new Error("Access denied");
      return updateService(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      setEditingField(null);
      toast.success("Service updated!");
    },
  });

  const createSubMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("sub_service_component.create")) throw new Error("Access denied");
      return createSubservice({ ...payload, serviceId: id, isActive: true });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      queryClient.invalidateQueries({ queryKey: ["subservices", id] });
      setIsSubserviceModalOpen(false);
      setNewSubData({ name: "", description: "" });
      toast.success("Sub-service created!");
    },
  });

  const updateSubGlobalMutation = useMutation({
    mutationFn: ({ subId, payload }) => {
      if (!canAccess("sub_service_component.update")) throw new Error("Access denied");
      return updateSubserviceGlobal(subId, { ...payload, serviceId: id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      queryClient.invalidateQueries({ queryKey: ["subservices", id] });
      setIsSubserviceModalOpen(false);
      setSelectedSubId(null);
      setNewSubData({ name: "", description: "" });
      toast.success("Sub-service updated!");
    },
  });

  const deleteSubGlobalMutation = useMutation({
    mutationFn: ({ subId, newStatus }) => {
      if (!canAccess("sub_service_component.status")) throw new Error("Access denied");
      return deleteSubserviceGlobal(subId, newStatus);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      queryClient.invalidateQueries({ queryKey: ["subservices", id] });
    },
  });

  const addLocationsMutation = useMutation({
    mutationFn: (locationIds) => {
      if (!canAccess("service.manage_locations")) throw new Error("Access denied");
      return addServiceLocations(id, locationIds);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      setIsLocationModalOpen(false);
      setSelectedLocIds([]);
    },
  });

  const removeLocationMutation = useMutation({
    mutationFn: (locId) => {
      if (!canAccess("service.manage_locations")) throw new Error("Access denied");
      return removeServiceLocation(id, locId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
    },
  });

  const addTiersMutation = useMutation({
    mutationFn: (tierIds) => {
      if (!canAccess("service.manage_tiers")) throw new Error("Access denied");
      return addServiceTiers(id, tierIds);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      setIsTierModalOpen(false);
      setSelectedTierIds([]);
    },
  });

  const removeTierMutation = useMutation({
    mutationFn: (tierId) => {
      if (!canAccess("service.manage_tiers")) throw new Error("Access denied");
      return removeServiceTier(id, tierId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
    },
  });

  const bulkComponentMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("service_component.upsert")) throw new Error("Access denied");
      // Directly pass the payload to match the backend expectation
      console.log("📡 API CALL with:", payload);
      return bulkCreateServiceComponents(payload, payload.isDelete);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      setIsServiceComponentModalOpen(false);
      setTempComponents([]);
      setServiceCompTierIds([]);
    },
  });

  const pricingMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("service_pricing.update")) throw new Error("Access denied");
      return bulkUpdateServicePricing(payload, payload.isDelete);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      queryClient.invalidateQueries({ queryKey: ["serviceFullPricing", id] });
      queryClient.invalidateQueries({ queryKey: ["servicePricingResolve", id] });
      setIsPricingModalOpen(false);
      setIsSingleModalOpen(false);
      setBulkPrices({});
      setSingleTierId("");
      setSingleCompId("");
      setSingleLocId("");
      setSinglePrice("");
      toast.success("Pricing updated successfully!");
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
      prev.includes(tierId) ? prev.filter((i) => i !== tierId) : [...prev, tierId],
    );
  };

  const handleMainImageUpload = async (e, type) => {
    if (!canAccess("service.update")) {
      toast.error("Access denied");
      return;
    }
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url;
      if (url) updateMutation.mutate({ [type]: url });
    } catch {
      toast.error("Upload failed");
    }
  };

  // Helper: get price from API data for a component+tier+location
  const getPriceFromService = useCallback(
    (compId, tierId, locId) => {
      const tierGroup =
        fullServiceData.components?.[tierId]?.components?.find(
          (c) => findId(c.componentId) === compId,
        ) || {};
      const locPricing = (tierGroup.pricing || []).find((p) => findId(p.locationId) === locId);
      return locPricing?.price ?? null;
    },
    [fullServiceData],
  );

  const getTaxProfileFromService = useCallback(
    (compId, tierId, locId) => {
      const tierGroup =
        fullServiceData.components?.[tierId]?.components?.find(
          (c) => findId(c.componentId) === compId,
        ) || {};
      const locPricing = (tierGroup.pricing || []).find((p) => findId(p.locationId) === locId);
      return findId(locPricing?.tax?.taxProfileId || locPricing?.taxProfileId) ?? "";
    },
    [fullServiceData],
  );

  const getTaxModeFromService = useCallback(
    (compId, tierId, locId) => {
      const tierGroup =
        fullServiceData.components?.[tierId]?.components?.find(
          (c) => findId(c.componentId) === compId,
        ) || {};
      const locPricing = (tierGroup.pricing || []).find((p) => findId(p.locationId) === locId);
      return locPricing?.tax?.priceMode || locPricing?.taxPriceMode || "EXCLUSIVE";
    },
    [fullServiceData],
  );

  // Tiers and Locations are no longer auto-selected. Leaving them empty means "All"

  useEffect(() => {
    const newBulk = {};
    const newBulkTaxProfiles = {};
    const newBulkTaxModes = {};
    if (selectedPricingLocIds.length > 0) {
      const locId = selectedPricingLocIds[0];
      allMappedComponents.forEach((sc) => {
        const scId = findId(sc.componentId) || findId(sc);
        const actualTierId = findId(sc.tierId);

        const existingPrice = getPriceFromService(scId, actualTierId, locId);
        const existingTaxProfileId = getTaxProfileFromService(scId, actualTierId, locId);
        const existingTaxPriceMode = getTaxModeFromService(scId, actualTierId, locId);

        const compositeKey = `${actualTierId}_${scId}`;
        newBulk[compositeKey] = existingPrice != null ? existingPrice : "";
        newBulkTaxProfiles[compositeKey] = existingTaxProfileId || defaultTaxProfileId;
        newBulkTaxModes[compositeKey] = existingTaxPriceMode || "EXCLUSIVE";
      });
    }
    setBulkPrices(newBulk);
    setBulkTaxProfiles(newBulkTaxProfiles);
    setBulkTaxModes(newBulkTaxModes);
  }, [
    selectedPricingTierId,
    selectedPricingLocIds,
    allMappedComponents,
    fullServiceData,
    defaultTaxProfileId,
    getPriceFromService,
    getTaxProfileFromService,
    getTaxModeFromService,
  ]);

  const buildBulkPricingPayload = (pricesMap, taxProfilesMap, taxModesMap, targetTierId) => {
    const existingTierComps = fullServiceData.components?.[targetTierId]?.components || [];
    const locCompMap = {};

    existingTierComps.forEach((comp) => {
      const compId = findId(comp.componentId);
      (comp.pricing || []).forEach((p) => {
        const locId = findId(p.locationId);
        if (!locCompMap[locId]) locCompMap[locId] = {};
        locCompMap[locId][compId] = {
          price: Number(p.price),
          taxProfileId: findId(p.tax?.taxProfileId || p.taxProfileId) || defaultTaxProfileId,
          taxPriceMode: p.tax?.priceMode || p.taxPriceMode || "EXCLUSIVE",
        };
      });
    });

    const mappedCompsForTier = allMappedComponents.filter(
      (c) => String(c.tierId) === String(findId(targetTierId)),
    );
    const validComponentIds = new Set(
      mappedCompsForTier.map((c) => findId(c.componentId) || findId(c.component) || findId(c)),
    );
    selectedPricingLocIds.forEach((locId) => {
      if (!locCompMap[locId]) locCompMap[locId] = {};
      Object.entries(pricesMap).forEach(([compositeKey, priceVal]) => {
        const [tId, cId] = compositeKey.split("_");

        // Skip if this price entry doesn't belong to the tier we are currently building payload for
        if (String(tId) !== String(findId(targetTierId))) return;
        if (!validComponentIds.has(cId)) return;

        if (priceVal !== "" && priceVal != null) {
          locCompMap[locId][cId] = {
            price: Number(priceVal),
            taxProfileId: taxProfilesMap[compositeKey] || defaultTaxProfileId,
            taxPriceMode: taxModesMap[compositeKey] || "EXCLUSIVE",
          };
        } else {
          delete locCompMap[locId][cId];
        }
      });
    });

    const pricingArray = Object.entries(locCompMap)
      .map(([locId, compMap]) => {
        const components = Object.entries(compMap)
          .filter(([, data]) => data.price != null && !isNaN(data.price) && data.price !== "")
          .map(([cId, data]) => ({
            componentId: cId,
            price: Number(data.price),
            taxProfileId: data.taxProfileId || defaultTaxProfileId,
            taxPriceMode: data.taxPriceMode || "EXCLUSIVE",
          }));
        return { locationId: locId, components };
      })
      .filter((p) => p.components.length > 0);

    return {
      serviceId: id,
      tierId: targetTierId,
      pricing: pricingArray,
    };
  };

  const handleOpenSingleEdit = (tId, cId, locId, existingPrice) => {
    if (!canAccess("service_pricing.update")) {
      toast.error("Access denied");
      return;
    }
    setSingleTierId(tId);
    setSingleCompId(cId);
    setSingleLocId(locId);
    setSinglePrice(existingPrice != null ? existingPrice : "");

    const existingTaxProfileId = getTaxProfileFromService(cId, tId, locId);
    const existingTaxPriceMode = getTaxModeFromService(cId, tId, locId);
    setSingleTaxProfileId(existingTaxProfileId || defaultTaxProfileId);
    setSingleTaxPriceMode(existingTaxPriceMode || "EXCLUSIVE");

    setIsSingleModalOpen(true);
  };

  const handleSaveSinglePricing = () => {
    if (!canAccess("service_pricing.update")) {
      toast.error("Access denied");
      return;
    }
    if (singlePrice === "" || isNaN(Number(singlePrice)))
      return toast.error("Enter a valid price.");

    const payload = buildPayloadForCell(
      singleTierId,
      singleLocId,
      singleCompId,
      Number(singlePrice),
      singleTaxProfileId || null,
      singleTaxPriceMode,
    );
    pricingMutation.mutate(payload);
  };

  const buildPayloadForCell = (
    tierId,
    locIdToChange,
    compIdToChange,
    newValue,
    taxProfileId,
    taxPriceMode,
  ) => {
    let tId = findId(tierId);

    // We reuse locCompMap logic from bulk payload builder to preserve other components
    const existingTierComps = fullServiceData.components?.[tId]?.components || [];
    const locCompMap = {};

    existingTierComps.forEach((comp) => {
      const compId = findId(comp.componentId);
      (comp.pricing || []).forEach((p) => {
        const locId = findId(p.locationId);
        if (!locCompMap[locId]) locCompMap[locId] = {};
        locCompMap[locId][compId] = {
          price: Number(p.price),
          taxProfileId: findId(p.tax?.taxProfileId || p.taxProfileId) || defaultTaxProfileId,
          taxPriceMode: p.tax?.priceMode || p.taxPriceMode || "EXCLUSIVE",
        };
      });
    });

    // Apply the specific change
    if (!locCompMap[locIdToChange]) locCompMap[locIdToChange] = {};
    if (newValue === null) {
      delete locCompMap[locIdToChange][compIdToChange];
    } else {
      locCompMap[locIdToChange][compIdToChange] = {
        price: newValue,
        taxProfileId: taxProfileId || defaultTaxProfileId,
        taxPriceMode: taxPriceMode || "EXCLUSIVE",
      };
    }

    const pricingArray = Object.entries(locCompMap)
      .map(([locId, compMap]) => {
        const components = Object.entries(compMap)
          .filter(([, data]) => data.price != null && !isNaN(data.price) && data.price !== "")
          .map(([cId, data]) => ({
            componentId: cId,
            price: Number(data.price),
            taxProfileId: data.taxProfileId || defaultTaxProfileId,
            taxPriceMode: data.taxPriceMode || "EXCLUSIVE",
          }));
        return { locationId: locId, components };
      })
      .filter((p) => p.components.length > 0);

    return {
      serviceId: id,
      tierId: tId,
      pricing: pricingArray,
    };
  };

  // --- 📊 PRICING DATA COMPILER FOR DISPLAY ---
  const displayPricingData = useMemo(() => {
    const rows = [];
    const targetTiers = pricingTierId
      ? [pricingTierId]
      : (serviceData.tiers || []).map((t) => resolveTierId(t, allTiersList));
    const targetLocs = pricingLocId
      ? [pricingLocId]
      : (serviceData.locations || []).map((l) => findId(l));

    allMappedComponents.forEach((comp) => {
      const cTierId = String(comp.tierId);

      if (!targetTiers.map(String).includes(cTierId)) return;

      const compId = findId(comp.componentId) || findId(comp.component) || findId(comp);

      targetLocs.forEach((lId) => {
        let price = null;
        let taxProfileId = null;
        let taxPriceMode = null;

        let tierObj = { components: [] };
        if (Array.isArray(fullServiceData.components)) {
          tierObj = fullServiceData.components.find(
            (t) => String(findId(t.tierId)) === String(cTierId),
          ) || { components: [] };
        } else if (fullServiceData.components) {
          tierObj = fullServiceData.components[cTierId] || { components: [] };
        }

        const fullComp = (tierObj.components || []).find(
          (c) => String(findId(c.componentId)) === String(compId),
        );

        if (fullComp) {
          const locPricing = (fullComp.pricing || []).find(
            (p) => String(findId(p.locationId)) === String(lId),
          );
          if (locPricing) {
            price = locPricing.price;
            taxProfileId = findId(locPricing.tax?.taxProfileId || locPricing.taxProfileId);
            taxPriceMode = locPricing.tax?.priceMode || locPricing.taxPriceMode;
          }
        }

        const isPriceConfigured = price != null;

        let pricingStr = "—";
        if (isPriceConfigured) {
          pricingStr = `₹${price}`;
        }

        rows.push({
          id: `${cTierId}-${lId}-${compId}`,
          tierId: cTierId,
          tierName: comp.tierName || "Tier",
          componentId: compId,
          locationId: lId,
          componentName: comp.name || "Component",
          locationName:
            serviceData.locations?.find((l) => String(findId(l)) === String(lId))?.name ||
            "Location",
          pricingDetail: pricingStr,
          rawPrice: isPriceConfigured ? price : null,
          taxProfileId,
          taxPriceMode,
          componentData: comp,
        });
      });
    });

    return rows;
  }, [
    fullServiceData,
    pricingTierId,
    pricingLocId,
    allTiersList,
    serviceData.tiers,
    serviceData.locations,
    allMappedComponents,
  ]);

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
          {/* Diagnosis Button */}
          <button
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 14px",
              background: serviceData.isActive ? "#f0fdf4" : "#fff7ed",
              color: serviceData.isActive ? "#05cd99" : "#f97316",
              border: serviceData.isActive ? "1px solid #bbf7d0" : "1px solid #fed7aa",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
              flexShrink: 0,
              marginLeft: "auto",
            }}
            disabled={isDiagnosticsLoading}
            onClick={async () => {
              setIsDiagnosticsLoading(true);
              try {
                // Use fetchServiceFullPricing to get the complete tree (service, tiers, locations, components)
                const data = await fetchServiceFullPricing(id);
                const serviceObj = data?.service || {};

                if (serviceObj.isActive === true) {
                  toast.success(`✅ Service is ACTIVE`, { duration: 4000, icon: "🟢" });
                } else {
                  const reasons = [];
                  if (!serviceObj.name) reasons.push("Name missing");
                  if (
                    !serviceObj.description &&
                    !serviceObj.fullDescription &&
                    !serviceObj.shortDescription
                  )
                    reasons.push("Description missing");
                  if (!serviceObj.thumbnailImage) reasons.push("Thumbnail missing");
                  if (!data.tiers || data.tiers.length === 0) reasons.push("No Tiers");
                  if (!data.locations || data.locations.length === 0) reasons.push("No Locations");
                  if (!data.components || Object.keys(data.components || {}).length === 0)
                    reasons.push("No Components mapped");

                  if (reasons.length === 0) {
                    try {
                      if (!canAccess("service.status")) {
                        toast.error("Activation requires service.status");
                        return;
                      }
                      await updateServiceStatusAPI(id, { isActive: true, confirmed: true }, true);
                      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
                      toast.success(`Service has been AUTO-ACTIVATED successfully!`);
                    } catch {
                      // Error handled in API
                    }
                  } else {
                    toast.error(`Service is INACTIVE — ${reasons.join(", ")}`, { duration: 6000 });
                  }
                }
              } catch {
                toast.error("Failed to fetch diagnostics");
              } finally {
                setIsDiagnosticsLoading(false);
              }
            }}
          >
            {isDiagnosticsLoading ? (
              <Loader2 size={13} className="gx-spin" />
            ) : (
              <Stethoscope size={13} />
            )}
            Diagnosis
          </button>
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
                        <div className={styles.descriptionValue}>{serviceData.name}</div>
                        <PermissionGuard capability="service.update">
                          <button
                            className={styles.editBtnGhost}
                            onClick={() => {
                              setEditingField("name");
                              setEditValue(serviceData.name);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                        </PermissionGuard>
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
                          {categoriesList.find((c) => c._id === serviceData.categoryId)?.label ||
                            categoriesList.find((c) => c._id === serviceData.categoryId)?.name ||
                            serviceData.category ||
                            "Uncategorized"}
                        </div>
                        <PermissionGuard capability="service.update">
                          <button
                            className={styles.editBtnGhost}
                            onClick={() => {
                              setEditingField("categoryId");
                              setEditValue(serviceData.categoryId || "");
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                        </PermissionGuard>
                      </>
                    )}
                  </div>
                </div>
                <div className={styles.detailRow}>
                  <label className={styles.fieldLabel}>COMMISSION PERCENTAGE (%)</label>
                  <div className={styles.valueWithIcon}>
                    {editingField === "commissionPercentage" ? (
                      <>
                        <input
                          type="number"
                          className={styles.priceInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        />
                        <Check
                          size={18}
                          color="#1089cb"
                          style={{ cursor: "pointer" }}
                          onClick={() => {
                            if (!editValue) return toast.error("Required field");
                            updateMutation.mutate({ commissionPercentage: Number(editValue) });
                          }}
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
                          {serviceData.commissionPercentage != null
                            ? `${serviceData.commissionPercentage}%`
                            : "0%"}
                        </div>
                        <PermissionGuard capability="service.update">
                          <button
                            className={styles.editBtnGhost}
                            onClick={() => {
                              setEditingField("commissionPercentage");
                              setEditValue(serviceData.commissionPercentage || 0);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                        </PermissionGuard>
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
                      <PermissionGuard capability="service.update">
                        <button
                          className={styles.editBtnGhost}
                          onClick={() => {
                            setEditingField("shortDescription");
                            setEditValue(serviceData.shortDescription || "");
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                      </PermissionGuard>
                    </>
                  )}
                </div>
              </div>

              <div className={styles.detailRow}>
                <label className={styles.fieldLabel}>FULL DESCRIPTION</label>
                <div className={styles.valueWithIcon}>
                  {editingField === "fullDescription" ? (
                    <div style={{ flex: 1, minWidth: "300px" }}>
                      <RichTextEditor value={editValue} onChange={(html) => setEditValue(html)} />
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
                      <PermissionGuard capability="service.update">
                        <button
                          className={styles.editBtnGhost}
                          onClick={() => {
                            setEditingField("fullDescription");
                            setEditValue(serviceData.fullDescription || "");
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                      </PermissionGuard>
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
                    <img src={serviceData.thumbnailImage || "/placeholder.png"} alt="Thumb" />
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
                    <img src={serviceData.bannerImage || "/placeholder.png"} alt="Banner" />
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
                  disabled={!canAccess("service.manage_locations")}
                  className={styles.addNewBtn}
                  onClick={() => {
                    const currentLocIds = (serviceData.locations || []).map(
                      (l) => findId(l) || l.locationId,
                    );
                    setSelectedLocIds(currentLocIds);
                    setIsLocationModalOpen(true);
                  }}
                >
                  <PlusCircle size={16} /> Manage Locations
                </button>
              </div>
              <Table
                loading={isFetchingService}
                columns={[
                  {
                    header: "Location Name",
                    key: "name",
                    render: (loc) => (typeof loc === "string" ? loc : loc.name || loc.cityName),
                  },
                  {
                    header: "Status",
                    key: "isActive",
                    render: () => <span style={{ color: "#000", fontWeight: 400 }}>Active</span>,
                  },
                  {
                    header: "Actions",
                    key: "actions",
                    render: (loc) => (
                      <div style={{ display: "flex", gap: "10px" }}>
                        <button
                          disabled={!canAccess("service.manage_locations")}
                          className={styles.deleteBtnTable}
                          title="Remove Location"
                          onClick={() => {
                            if (!window.confirm("Remove this location from the service?")) return;
                            const locId = findId(loc);
                            removeLocationMutation.mutate(locId);
                          }}
                        >
                          <Trash2 size={16} color="#ef4444" />
                        </button>
                      </div>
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
                  disabled={!canAccess("service.manage_tiers")}
                  className={styles.addNewBtn}
                  onClick={() => {
                    const currentTierIds = (serviceData.tiers || []).map(
                      (t) => findId(t) || t.tierId,
                    );
                    setSelectedTierIds(currentTierIds);
                    setIsTierModalOpen(true);
                  }}
                >
                  <PlusCircle size={16} /> Manage Tiers
                </button>
              </div>
              <Table
                loading={isFetchingService}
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
                      <span style={{ textTransform: "capitalize" }}>{t.type || "Standard"}</span>
                    ),
                  },
                  {
                    header: "Status",
                    key: "isActive",
                    render: () => <span style={{ color: "#000", fontWeight: 400 }}>Active</span>,
                  },
                  {
                    header: "Actions",
                    key: "actions",
                    render: (t) => (
                      <div style={{ display: "flex", gap: "10px" }}>
                        <button
                          disabled={!canAccess("service.manage_tiers")}
                          className={styles.deleteBtnTable}
                          title="Remove Tier"
                          onClick={() => {
                            if (!window.confirm("Remove this tier from the service?")) return;
                            const tierId = findId(t) || t.tierId;
                            removeTierMutation.mutate(tierId);
                          }}
                        >
                          <Trash2 size={16} color="#ef4444" />
                        </button>
                      </div>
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
                  disabled={!canAccess("sub_service_component.create")}
                  className={styles.addNewBtn}
                  onClick={() => setIsSubserviceModalOpen(true)}
                >
                  <PlusCircle size={16} /> New Sub Service
                </button>
              </div>
              <Table
                loading={isFetchingSubservices}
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
                        return <div style={{ fontSize: "13px" }}>{truncated}</div>;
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
                    header: "Status",
                    key: "isActive",
                    render: (ss) => (
                      <span
                        style={{
                          color: "#000",
                          padding: "6px 0px",
                          fontSize: "14px",
                          fontWeight: 400,
                        }}
                      >
                        {ss.isActive !== false ? "Active" : "Inactive"}
                      </span>
                    ),
                  },
                  {
                    header: "Actions",
                    key: "actions",
                    render: (ss) => (
                      <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
                        <button
                          style={{ background: "none", border: "none", padding: 0 }}
                          onClick={() => {
                            setNewSubData({
                              name: ss.name,
                              description: ss.description,
                            });
                            setSelectedSubId(findId(ss));
                            setIsSubserviceModalOpen(true);
                          }}
                        >
                          <Pencil size={18} color="#1089cb" style={{ cursor: "pointer" }} />
                        </button>
                        <button
                          style={{ background: "none", border: "none", padding: 0 }}
                          onClick={() => {
                            const isCurrentlyActive = ss.isActive !== false;
                            if (
                              window.confirm(
                                `Are you sure you want to ${isCurrentlyActive ? "deactivate" : "activate"} this sub-service?`,
                              )
                            ) {
                              deleteSubGlobalMutation.mutate({
                                subId: findId(ss),
                                newStatus: !isCurrentlyActive,
                              });
                            }
                          }}
                        >
                          {ss.isActive !== false ? (
                            <Trash2 size={18} color="#ee5d50" style={{ cursor: "pointer" }} />
                          ) : (
                            <UserCheck size={18} color="#015F9D" style={{ cursor: "pointer" }} />
                          )}
                        </button>
                      </div>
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
                  disabled={!canAccess("service_component.upsert")}
                  className={styles.addNewBtn}
                  onClick={() => {
                    setTempComponents([]);
                    setExistingServiceComponents([]);
                    setServiceCompTierIds([]);
                    setIsServiceComponentModalOpen(true);
                  }}
                >
                  <PlusCircle size={16} /> Map Component
                </button>
              </div>

              <Table
                loading={isFetchingAllMappings}
                columns={[
                  {
                    header: "Tier",
                    key: "tierName",
                    render: (c) => c.tierName,
                  },
                  {
                    header: "Component",
                    key: "name",
                    render: (c) => (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span style={{ fontWeight: 600, color: "#1e293b" }}>{c.name}</span>
                        {c.isRequired && (
                          <span
                            style={{
                              fontSize: "10px",
                              color: "#ef4444",
                              background: "#fef2f2",
                              padding: "2px 6px",
                              borderRadius: "4px",
                              border: "1px solid #fecaca",
                            }}
                          >
                            Required
                          </span>
                        )}
                        {c.isBundledProduct && (
                          <span
                            style={{
                              fontSize: "10px",
                              color: "#8b5cf6",
                              background: "#f3e8ff",
                              padding: "2px 6px",
                              borderRadius: "4px",
                              border: "1px solid #ddd6fe",
                            }}
                          >
                            Bundled Product
                          </span>
                        )}
                      </div>
                    ),
                  },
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
                          disabled={!canAccess("service_component.upsert")}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                          }}
                          title="Edit Mapping"
                          onClick={async () => {
                            const tId = resolveTierId(c.tierId, allTiersList);
                            setServiceCompTierIds([tId]);

                            try {
                              const existing = await fetchServiceComponentsByTier(id, tId);
                              const compIdToEdit =
                                findId(c.componentId) || findId(c.component) || findId(c);

                              setExistingServiceComponents(
                                existing.filter((e) => {
                                  const eId =
                                    findId(e.componentId) || findId(e.component) || findId(e);
                                  return String(eId) !== String(compIdToEdit);
                                }),
                              );

                              const editingComp = existing.find((e) => {
                                const eId =
                                  findId(e.componentId) || findId(e.component) || findId(e);
                                return String(eId) === String(compIdToEdit);
                              });

                              if (editingComp) {
                                setTempComponents([
                                  {
                                    componentId:
                                      findId(editingComp.componentId) ||
                                      findId(editingComp.component) ||
                                      findId(editingComp),
                                    name: editingComp.name,
                                    isRequired: editingComp.isRequired,
                                    items: (editingComp.items || []).map((it) => findId(it)),
                                    selectedBundleItems: (editingComp.items || []).map((it) =>
                                      findId(it),
                                    ),
                                  },
                                ]);
                              } else {
                                setTempComponents([]);
                              }

                              setIsServiceComponentModalOpen(true);
                            } catch {
                              toast.error("Failed to load mapping data");
                            }
                          }}
                        >
                          <Pencil size={16} color="#1089cb" />
                        </button>
                        <button
                          disabled={!canAccess("service_component.upsert")}
                          className={styles.deleteBtnTable}
                          title="Remove Mapping"
                          onClick={async () => {
                            if (!window.confirm("Remove this component from the tier?")) return;
                            const tId = resolveTierId(c.tierId, allTiersList);
                            try {
                              const existing = await fetchServiceComponentsByTier(id, tId);
                              const compIdToRemove =
                                findId(c.componentId) || findId(c.component) || findId(c);
                              const filtered = existing.filter((e) => {
                                const existingCompId =
                                  findId(e.componentId) || findId(e.component) || findId(e);
                                return String(existingCompId) !== String(compIdToRemove);
                              });

                              const payload = {
                                serviceId: id,
                                tierId: tId,
                                components: filtered.map((e) => {
                                  const compPayload = {
                                    componentId: findId(e.componentId),
                                    name: e.name,
                                    isRequired: e.isRequired,
                                  };
                                  if (e.isBundledProduct || (e.items && e.items.length > 0)) {
                                    compPayload.items = (e.items || []).map((it) => findId(it));
                                  }
                                  return compPayload;
                                }),
                              };

                              bulkComponentMutation.mutate(payload);
                            } catch {
                              toast.error("Failed to remove component");
                            }
                          }}
                        >
                          <Trash2 size={16} />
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
                <button
                  disabled={!canAccess("service_pricing.update")}
                  className={styles.addNewBtn}
                  onClick={() => setIsPricingModalOpen(true)}
                >
                  <PlusCircle size={16} /> Add / Update Pricing
                </button>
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
                    <option value="">All Tiers</option>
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
                        if (selectedPricingLocIds.length === (serviceData.locations || []).length) {
                          setSelectedPricingLocIds([]);
                        } else {
                          setSelectedPricingLocIds(
                            (serviceData.locations || []).map((l) => findId(l)),
                          );
                        }
                      }}
                    >
                      {selectedPricingLocIds.length === (serviceData.locations || []).length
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
                      onClick={() => setIsLocPricingDropdownOpen(!isLocPricingDropdownOpen)}
                    >
                      {selectedPricingLocIds.length === 0 ? (
                        <span style={{ color: "#94a3b8" }}>All Locations</span>
                      ) : (
                        selectedPricingLocIds.map((locId) => {
                          const loc = serviceData.locations?.find((l) => findId(l) === locId);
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
                          const isSelected = selectedPricingLocIds.includes(locId);
                          return (
                            <div
                              key={locId}
                              style={{
                                padding: "8px 12px",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                background: isSelected ? "#f8fafc" : "transparent",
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

              {/* Pricing Table - read-only display */}
              {displayPricingData.length > 0 ? (
                <Table
                  loading={isFetchingResolvedPricing || isFetchingFullPricing}
                  columns={[
                    {
                      header: "Component",
                      key: "componentName",
                      render: (row) => {
                        const sc = row.componentData;
                        return (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              flexWrap: "wrap",
                            }}
                          >
                            <span style={{ fontWeight: 600, color: "#1e293b" }}>{sc.name}</span>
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
                              <span key={findId(it)} className={styles.itemTag}>
                                {it.name || it.label || "Item"}
                              </span>
                            ))}
                            {(sc.items || []).length > 3 && (
                              <span style={{ fontSize: "10px", color: "#94a3b8" }}>
                                +{(sc.items || []).length - 3} more
                              </span>
                            )}
                          </div>
                        );
                      },
                    },
                    {
                      header: "Tier",
                      key: "tierName",
                      render: (row) => (
                        <span style={{ color: "#475569" }}>{row.tierName || "—"}</span>
                      ),
                    },
                    {
                      header: "Location",
                      key: "locationName",
                      render: (row) => <span style={{ color: "#475569" }}>{row.locationName}</span>,
                    },
                    {
                      header: "Pricing Details",
                      key: "pricingDetail",
                      render: (row) => {
                        const isNotSet = row.pricingDetail === "—";
                        return (
                          <span
                            style={{
                              display: "inline-block",
                              padding: isNotSet ? "2px 0px" : "4px 10px",
                              background: isNotSet ? "none" : "#f0f9ff",
                              color: isNotSet ? "#a3aed0" : "#1089cb",
                              borderRadius: "6px",
                              fontSize: "12px",
                              fontWeight: isNotSet ? 400 : 600,
                            }}
                          >
                            {isNotSet ? "Not set" : row.pricingDetail}
                          </span>
                        );
                      },
                    },
                    {
                      header: "Tax Info",
                      key: "taxInfo",
                      render: (row) => {
                        if (row.rawPrice == null || !row.taxProfileId)
                          return <span style={{ color: "#a3aed0" }}>—</span>;
                        const tax = taxesList?.find((t) => findId(t) === row.taxProfileId);
                        if (!tax) return <span style={{ color: "#a3aed0" }}>—</span>;
                        return (
                          <div
                            style={{ display: "flex", flexDirection: "column", fontSize: "12px" }}
                          >
                            <span style={{ fontWeight: 600, color: "#475569" }}>{tax.name}</span>
                            <span style={{ fontSize: "10px", color: "#94a3b8" }}>
                              {row.taxPriceMode || "EXCLUSIVE"}
                            </span>
                          </div>
                        );
                      },
                    },
                    {
                      header: "Action",
                      key: "actions",
                      render: (row) => (
                        <div style={{ display: "flex", gap: "12px" }}>
                          {row.rawPrice != null && (
                            <>
                              <button
                                disabled={!canAccess("service_pricing.update")}
                                onClick={() =>
                                  handleOpenSingleEdit(
                                    row.tierId,
                                    row.componentId,
                                    row.locationId,
                                    row.rawPrice,
                                  )
                                }
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  cursor: "pointer",
                                  color: "#3182ce",
                                  padding: "4px",
                                }}
                                title="Edit Price"
                              >
                                <Pencil size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      ),
                    },
                  ]}
                  data={displayPricingData}
                />
              ) : (
                <div className={styles.noDataState} style={{ height: "200px" }}>
                  <p>No pricing details found. Check your mapped components.</p>
                </div>
              )}
            </div>
          )}

          {/* Bulk Pricing Modal Popup */}
          {canAccess("service_pricing.update") && isPricingModalOpen && (
            <Modal
              isOpen={true}
              onClose={() => {
                setIsPricingModalOpen(false);
              }}
              title="Add / Update Component Pricing"
            >
              <div
                className={styles.modalContent}
                style={{ padding: "24px", minWidth: "480px", maxHeight: "80vh", overflowY: "auto" }}
              >
                {/* Tier selector */}
                <label
                  className={styles.fieldLabel}
                  style={{
                    display: "block",
                    marginBottom: "6px",
                    fontSize: "12px",
                    color: "#718096",
                  }}
                >
                  SELECT TIER
                </label>
                <select
                  className={styles.priceInput}
                  style={{
                    width: "100%",
                    height: "42px",
                    borderRadius: "10px",
                    fontSize: "14px",
                    marginBottom: "20px",
                  }}
                  value={selectedPricingTierId || ""}
                  onChange={(e) => setSelectedPricingTierId(e.target.value)}
                >
                  <option value="">All Tiers</option>
                  {(serviceData.tiers || []).map((t) => {
                    const actualTierId = resolveTierId(t, allTiersList);
                    return (
                      <option key={findId(t)} value={actualTierId}>
                        {t.name || t.tierName || "Tier"}
                      </option>
                    );
                  })}
                </select>

                {/* Location Multi-Select for Modal */}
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
                      SELECT LOCATIONS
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
                        if (selectedPricingLocIds.length === (serviceData.locations || []).length) {
                          setSelectedPricingLocIds([]);
                        } else {
                          setSelectedPricingLocIds(
                            (serviceData.locations || []).map((l) => findId(l)),
                          );
                        }
                      }}
                    >
                      {selectedPricingLocIds.length === (serviceData.locations || []).length
                        ? "Deselect All"
                        : "Select All"}
                    </button>
                  </div>
                  <div
                    style={{ position: "relative", marginBottom: "24px" }}
                    ref={modalDropdownRef}
                  >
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
                        border: isModalLocDropdownOpen ? "1px solid #1089cb" : "1px solid #e2e8f0",
                      }}
                      onClick={() => setIsModalLocDropdownOpen(!isModalLocDropdownOpen)}
                    >
                      {selectedPricingLocIds.length === 0 ? (
                        <span style={{ color: "#94a3b8" }}>Select Locations...</span>
                      ) : (
                        selectedPricingLocIds.map((locId) => {
                          const loc = serviceData.locations?.find((l) => findId(l) === locId);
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

                    {isModalLocDropdownOpen && (
                      <div
                        style={{
                          position: "absolute",
                          top: "100%",
                          left: 0,
                          width: "100%",
                          background: "#fff",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                          marginTop: "4px",
                          zIndex: 10,
                          maxHeight: "200px",
                          overflowY: "auto",
                          boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                        }}
                      >
                        <div
                          style={{
                            padding: "8px 12px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            background: "#f8fafc",
                            borderBottom: "1px solid #e2e8f0",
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
                            onClick={() => setIsModalLocDropdownOpen(false)}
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

                        {(serviceData.locations || []).map((loc) => {
                          const locId = findId(loc);
                          const isSelected = selectedPricingLocIds.includes(locId);

                          return (
                            <div
                              key={locId}
                              style={{
                                padding: "8px 12px",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                background: isSelected ? "#f8fafc" : "transparent",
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

                {/* Component Price Inputs */}
                {selectedPricingLocIds.length > 0 ? (
                  <>
                    <label
                      className={styles.fieldLabel}
                      style={{
                        display: "block",
                        marginBottom: "12px",
                        fontSize: "12px",
                        color: "#718096",
                      }}
                    >
                      SET PRICES FOR COMPONENTS
                    </label>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                        marginBottom: "24px",
                      }}
                    >
                      {allMappedComponents
                        .filter(
                          (sc) =>
                            !selectedPricingTierId ||
                            findId(sc.tierId) === findId(selectedPricingTierId),
                        )
                        .map((sc) => {
                          const scId = findId(sc.componentId) || findId(sc);
                          const compDef = allComponents.find((c) => findId(c) === scId);
                          const isBundled = Boolean(compDef?.isBundled);
                          const bundleItems = (fetchedBundleItems[scId] || []).filter(
                            (item) => item.isActive !== false,
                          );

                          // Determine Tier Name for badge
                          const tierName = !selectedPricingTierId
                            ? allTiersList.find((t) => findId(t) === findId(sc.tierId))?.name ||
                              "Tier"
                            : null;

                          // Fetch bundle items if bundled and not yet fetched
                          if (isBundled && !fetchedBundleItems[scId]) {
                            fetchComponentItems(scId)
                              .then((res) => {
                                const items = res?.data || res || [];
                                setFetchedBundleItems((prev) => ({ ...prev, [scId]: items }));
                              })
                              .catch(() => {});
                          }

                          return (
                            <div
                              key={`${findId(sc.tierId)}_${scId}`}
                              style={{
                                background: "#f8fafc",
                                borderRadius: "10px",
                                padding: "12px 14px",
                                border: "1px solid #e2e8f0",
                              }}
                            >
                              {/* Component row: name + price */}
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: "12px",
                                }}
                              >
                                <div>
                                  <span
                                    style={{ fontWeight: 600, color: "#1e293b", fontSize: "13px" }}
                                  >
                                    {sc.name}
                                  </span>
                                  {tierName && (
                                    <span
                                      style={{
                                        marginLeft: "8px",
                                        fontSize: "10px",
                                        background: "#f1f5f9",
                                        color: "#475569",
                                        padding: "2px 6px",
                                        borderRadius: "4px",
                                        fontWeight: 600,
                                        border: "1px solid #cbd5e1",
                                      }}
                                    >
                                      {tierName}
                                    </span>
                                  )}
                                  {isBundled && (
                                    <span
                                      style={{
                                        marginLeft: "8px",
                                        fontSize: "10px",
                                        background: "#e0f2fe",
                                        color: "#0369a1",
                                        padding: "2px 6px",
                                        borderRadius: "4px",
                                        fontWeight: 600,
                                      }}
                                    >
                                      Bundled
                                    </span>
                                  )}
                                </div>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    flexShrink: 0,
                                  }}
                                >
                                  <span style={{ color: "#94a3b8", fontWeight: 600 }}>₹</span>
                                  <input
                                    type="number"
                                    className={styles.priceInput}
                                    style={{
                                      width: "120px",
                                      padding: "8px 10px",
                                      fontSize: "14px",
                                      borderRadius: "8px",
                                    }}
                                    value={
                                      bulkPrices[`${findId(sc.tierId)}_${scId}`] !== undefined
                                        ? bulkPrices[`${findId(sc.tierId)}_${scId}`]
                                        : ""
                                    }
                                    onChange={(e) =>
                                      setBulkPrices((prev) => ({
                                        ...prev,
                                        [`${findId(sc.tierId)}_${scId}`]: e.target.value,
                                      }))
                                    }
                                    placeholder="0"
                                  />
                                </div>
                              </div>

                              {/* Tax profile and mode row */}
                              <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                                <div style={{ flex: 1 }}>
                                  <label
                                    style={{
                                      display: "block",
                                      marginBottom: "4px",
                                      fontSize: "11px",
                                      color: "#64748b",
                                      fontWeight: 600,
                                    }}
                                  >
                                    TAX PROFILE
                                  </label>
                                  <select
                                    style={{
                                      width: "100%",
                                      padding: "6px 8px",
                                      fontSize: "12px",
                                      borderRadius: "6px",
                                      border: "1px solid #cbd5e1",
                                      background: "white",
                                      color: "#2b3674",
                                    }}
                                    value={bulkTaxProfiles[`${findId(sc.tierId)}_${scId}`] || ""}
                                    onChange={(e) =>
                                      setBulkTaxProfiles((prev) => ({
                                        ...prev,
                                        [`${findId(sc.tierId)}_${scId}`]: e.target.value,
                                      }))
                                    }
                                  >
                                    {(taxesList || []).map((tax) => (
                                      <option key={findId(tax)} value={findId(tax)}>
                                        {tax.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div style={{ width: "140px" }}>
                                  <label
                                    style={{
                                      display: "block",
                                      marginBottom: "4px",
                                      fontSize: "11px",
                                      color: "#64748b",
                                      fontWeight: 600,
                                    }}
                                  >
                                    TAX MODE
                                  </label>
                                  <select
                                    style={{
                                      width: "100%",
                                      padding: "6px 8px",
                                      fontSize: "12px",
                                      borderRadius: "6px",
                                      border: "1px solid #cbd5e1",
                                      background: "white",
                                      color: "#2b3674",
                                    }}
                                    value={
                                      bulkTaxModes[`${findId(sc.tierId)}_${scId}`] || "EXCLUSIVE"
                                    }
                                    onChange={(e) =>
                                      setBulkTaxModes((prev) => ({
                                        ...prev,
                                        [`${findId(sc.tierId)}_${scId}`]: e.target.value,
                                      }))
                                    }
                                  >
                                    <option value="EXCLUSIVE">EXCLUSIVE</option>
                                    <option value="INCLUSIVE">INCLUSIVE</option>
                                  </select>
                                </div>
                              </div>

                              {/* Bundle items for isBundled components */}
                              {isBundled && (
                                <div
                                  style={{
                                    marginTop: "10px",
                                    borderTop: "1px solid #e2e8f0",
                                    paddingTop: "10px",
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "11px",
                                      color: "#64748b",
                                      fontWeight: 600,
                                      display: "block",
                                      marginBottom: "8px",
                                    }}
                                  >
                                    BUNDLE ITEMS
                                  </span>
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                                    {bundleItems.length > 0 ? (
                                      bundleItems.map((item) => {
                                        const itemId = findId(item);
                                        const isSelected = (
                                          sc.selectedBundleItems ||
                                          sc.items ||
                                          []
                                        )
                                          .map((i) => findId(i) || i)
                                          .includes(itemId);
                                        return (
                                          <span
                                            key={itemId}
                                            style={{
                                              padding: "4px 10px",
                                              borderRadius: "20px",
                                              fontSize: "11px",
                                              background: isSelected ? "#1089cb" : "#f1f5f9",
                                              color: isSelected ? "#fff" : "#475569",
                                              border: `1px solid ${isSelected ? "#1089cb" : "#cbd5e1"}`,
                                            }}
                                          >
                                            {item.name}
                                            {item.price > 0 ? ` (₹${item.price})` : ""}
                                          </span>
                                        );
                                      })
                                    ) : (
                                      <span style={{ fontSize: "11px", color: "#a3aed0" }}>
                                        Loading bundle items...
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                      <button
                        className={styles.editBtnGhost}
                        style={{
                          padding: "8px 20px",
                          borderRadius: "8px",
                          border: "1px solid #e2e8f0",
                        }}
                        onClick={() => setIsPricingModalOpen(false)}
                      >
                        Cancel
                      </button>
                      <button
                        className={styles.addNewBtn}
                        disabled={isSavingBulkPrices}
                        onClick={async () => {
                          const targetTiers = selectedPricingTierId
                            ? [selectedPricingTierId]
                            : [...new Set(allMappedComponents.map((c) => findId(c.tierId)))];

                          const payloads = [];
                          for (const tId of targetTiers) {
                            const payload = buildBulkPricingPayload(
                              bulkPrices,
                              bulkTaxProfiles,
                              bulkTaxModes,
                              tId,
                            );
                            if (payload.pricing.length > 0) {
                              payloads.push(payload);
                            }
                          }

                          if (payloads.length === 0) {
                            toast.error(
                              "At least one component must have a price. You cannot leave prices empty.",
                            );
                            return;
                          }

                          setIsSavingBulkPrices(true);
                          const tid = toast.loading("Updating service pricing...");

                          try {
                            // Call API directly for all tiers sequentially to avoid concurrent modification VersionError
                            for (const p of payloads) {
                              if (!canAccess("service_pricing.update"))
                                throw new Error("Access denied");
                              await bulkUpdateServicePricing(p, false, false);
                            }
                            toast.success("Service pricing updated successfully!", { id: tid });

                            queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
                            queryClient.invalidateQueries({ queryKey: ["serviceFullPricing", id] });
                            setIsPricingModalOpen(false);
                            setBulkPrices({});
                          } catch {
                            toast.error("Failed to update pricing", { id: tid });
                          } finally {
                            setIsSavingBulkPrices(false);
                          }
                        }}
                      >
                        {isSavingBulkPrices ? (
                          <Loader2 className="gx-spin" size={16} />
                        ) : (
                          <>
                            <Check size={16} /> Save All Prices
                          </>
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ textAlign: "center", color: "#94a3b8", padding: "24px 0" }}>
                    Select Location(s) to set prices.
                  </div>
                )}
              </div>
            </Modal>
          )}

          {/* Single Pricing Edit Modal */}
          <Modal
            isOpen={canAccess("service_pricing.update") && isSingleModalOpen}
            onClose={() => setIsSingleModalOpen(false)}
            title="Edit Pricing"
            size="sm"
          >
            <div
              style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "8px 0" }}
            >
              <div>
                <label className={styles.fieldLabel}>Value (₹)</label>
                <input
                  type="number"
                  className={styles.priceInput}
                  placeholder="e.g. 5000"
                  value={singlePrice}
                  onChange={(e) => setSinglePrice(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                  }}
                />
              </div>

              {/* Tax Profile */}
              <div>
                <label className={styles.fieldLabel}>Tax Profile</label>
                <select
                  value={singleTaxProfileId}
                  onChange={(e) => setSingleTaxProfileId(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                    background: "white",
                    color: "#2b3674",
                  }}
                >
                  {(taxesList || []).map((tax) => (
                    <option key={findId(tax)} value={findId(tax)}>
                      {tax.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tax Price Mode */}
              <div>
                <label className={styles.fieldLabel}>Tax Price Mode</label>
                <select
                  value={singleTaxPriceMode}
                  onChange={(e) => setSingleTaxPriceMode(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                    background: "white",
                    color: "#2b3674",
                  }}
                >
                  <option value="EXCLUSIVE">EXCLUSIVE</option>
                  <option value="INCLUSIVE">INCLUSIVE</option>
                </select>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  marginTop: "16px",
                }}
              >
                <button
                  onClick={() => setIsSingleModalOpen(false)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                    background: "white",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveSinglePricing}
                  disabled={pricingMutation.isPending}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#05cd99",
                    color: "white",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  {pricingMutation.isPending ? (
                    <Loader2 size={16} className="gx-spin" />
                  ) : (
                    <Check size={16} />
                  )}
                  Save
                </button>
              </div>
            </div>
          </Modal>

          {canAccess("service.manage_locations") && isLocationModalOpen && (
            <Modal
              isOpen={true}
              onClose={() => {
                setIsLocationModalOpen(false);
                clearLocationSearch();
              }}
              title="Add Locations"
            >
              <div className={styles.modalContent} style={{ padding: "0px", position: "relative" }}>
                <label
                  className={styles.fieldLabel}
                  style={{ marginBottom: "10px", display: "block" }}
                >
                  Select locations to add
                </label>

                {/* Custom Dropdown Trigger */}
                <div ref={dropdownRef} style={{ position: "relative", marginBottom: "20px" }}>
                  <button
                    type="button"
                    onClick={() => setIsLocPricingDropdownOpen(!isLocPricingDropdownOpen)}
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
                        transform: isLocPricingDropdownOpen ? "rotate(90deg)" : "none",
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
                        style={{ marginBottom: "10px" }}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <SearchInput
                          value={locationSearch}
                          onChange={setLocationSearch}
                          onSearch={submitLocationSearch}
                          ariaLabel="Search service locations"
                          fullWidth
                        />
                      </div>

                      <div style={{ maxHeight: "200px", overflowY: "auto" }}>
                        {isLocationsError ? (
                          <div style={{ padding: 12, textAlign: "center" }}>
                            <p>Unable to load locations.</p>

                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                refetchLocations();
                              }}
                            >
                              Retry
                            </button>
                          </div>
                        ) : isFetchingLocations ? (
                          <div style={{ padding: 12, textAlign: "center" }}>
                            <Loader2 size={18} className="gx-spin" />
                          </div>
                        ) : filteredLocationOptions.length === 0 ? (
                          <div
                            style={{
                              padding: 12,
                              textAlign: "center",
                              color: "#94a3b8",
                              fontSize: "13px",
                            }}
                          >
                            No locations found
                          </div>
                        ) : null}
                        {!isLocationsError &&
                          !isFetchingLocations &&
                          filteredLocationOptions.map((loc) => {
                            const locId = findId(loc);
                            const isSelected = selectedLocIds.includes(locId);

                            return (
                              <div
                                key={locId}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleLocSelection(locId);
                                }}
                                style={{
                                  padding: "10px 12px",
                                  borderRadius: "6px",
                                  cursor: "pointer",
                                  background: isSelected ? "#f0f9ff" : "transparent",
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  marginBottom: "2px",
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: "13px",
                                    color: isSelected ? "#1089cb" : "#1e293b",
                                    fontWeight: isSelected ? 600 : 400,
                                  }}
                                >
                                  {formatLocationOption(loc)}
                                </span>
                                {isSelected && <Check size={14} color="#1089cb" />}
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
                      const loc = allLocationsList.find((l) => findId(l) === locId);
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
                      clearLocationSearch();
                      setIsLocPricingDropdownOpen(false);
                    }}
                  >
                    Cancel
                  </button>
                  <PermissionGuard capability="service.create">
                    <button
                      className={styles.addNewBtn}
                      style={{
                        padding: "10px 30px",
                        borderRadius: "10px",
                        minWidth: "120px",
                      }}
                      onClick={() => {
                        const newLocObjects = selectedLocIds.map((locId) => {
                          return {
                            locationId: locId,
                          };
                        });
                        addLocationsMutation.mutate(newLocObjects);
                        setIsLocPricingDropdownOpen(false);
                      }}
                      disabled={selectedLocIds.length === 0 || addLocationsMutation.isPending}
                    >
                      {addLocationsMutation.isPending ? (
                        <Loader2 className="gx-spin" size={18} />
                      ) : (
                        `Add Location`
                      )}
                    </button>
                  </PermissionGuard>
                </div>
              </div>
            </Modal>
          )}

          {/* Tier Modal */}
          {canAccess("service.manage_tiers") && isTierModalOpen && (
            <Modal isOpen={true} onClose={() => setIsTierModalOpen(false)} title="Select Tiers">
              <div className={styles.modalContent} style={{ padding: "0px", position: "relative" }}>
                <label
                  className={styles.fieldLabel}
                  style={{ marginBottom: "10px", display: "block" }}
                >
                  Select tiers to add
                </label>

                <div ref={tierDropdownRef} style={{ position: "relative", marginBottom: "20px" }}>
                  <button
                    type="button"
                    onClick={() => setIsTierDropdownOpen(!isTierDropdownOpen)}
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
                        color: selectedTierIds.length ? "#1b2559" : "#a3aed0",
                      }}
                    >
                      {selectedTierIds.length
                        ? `${selectedTierIds.length} Tiers Selected`
                        : "Select Tier..."}
                    </span>
                    <ChevronRight
                      size={18}
                      style={{
                        transform: isTierDropdownOpen ? "rotate(90deg)" : "none",
                        transition: "transform 0.2s",
                      }}
                    />
                  </button>

                  {isTierDropdownOpen && (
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
                        style={{ marginBottom: "10px" }}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <SearchInput
                          value={tierSearch}
                          onChange={setTierSearch}
                          onSearch={submitTierSearch}
                          ariaLabel="Search service tiers"
                          fullWidth
                        />
                      </div>

                      <div style={{ maxHeight: "200px", overflowY: "auto" }}>
                        {isTiersError ? (
                          <div style={{ padding: 12, textAlign: "center" }}>
                            <p>Unable to load tiers.</p>

                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                refetchTiers();
                              }}
                            >
                              Retry
                            </button>
                          </div>
                        ) : isFetchingTiers ? (
                          <div style={{ padding: 12, textAlign: "center" }}>
                            <Loader2 size={18} className="gx-spin" />
                          </div>
                        ) : filteredTierOptions.length === 0 ? (
                          <div
                            style={{
                              padding: 12,
                              textAlign: "center",
                              color: "#94a3b8",
                              fontSize: "13px",
                            }}
                          >
                            No tiers found
                          </div>
                        ) : null}
                        {!isTiersError &&
                          !isFetchingTiers &&
                          filteredTierOptions.map((tier) => {
                            const tierId = findId(tier);
                            const isSelected = selectedTierIds.includes(tierId);

                            return (
                              <div
                                key={tierId}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleTierSelection(tierId);
                                }}
                                style={{
                                  padding: "10px 12px",
                                  borderRadius: "6px",
                                  cursor: "pointer",
                                  background: isSelected ? "#f0f9ff" : "transparent",
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  marginBottom: "2px",
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: "13px",
                                    color: isSelected ? "#1089cb" : "#1e293b",
                                    fontWeight: isSelected ? 600 : 400,
                                  }}
                                >
                                  {tier.name || tier.tierName}
                                </span>
                                {isSelected && <Check size={14} color="#1089cb" />}
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                {selectedTierIds.length > 0 && (
                  <div
                    style={{
                      marginBottom: "20px",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "8px",
                    }}
                  >
                    {selectedTierIds.map((tId) => {
                      const tier = allTiersList.find((t) => findId(t) === tId);
                      return (
                        <div
                          key={tId}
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
                            {tier?.name || tier?.tierName}
                          </span>
                          <X
                            size={14}
                            style={{ cursor: "pointer", color: "#64748b" }}
                            onClick={() => handleToggleTierSelection(tId)}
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
                      setIsTierModalOpen(false);
                      setSelectedTierIds([]);
                      clearTierSearch();
                      setIsTierDropdownOpen(false);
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
                      const newTierObjects = selectedTierIds.map((tId) => {
                        return {
                          tierId: tId,
                        };
                      });
                      addTiersMutation.mutate(newTierObjects);
                      setIsTierDropdownOpen(false);
                    }}
                    disabled={addTiersMutation.isPending}
                  >
                    {addTiersMutation.isPending ? (
                      <Loader2 className="gx-spin" size={18} />
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                </div>
              </div>
            </Modal>
          )}

          {/* Subservice Modal */}
          {canAccess(
            selectedSubId ? "sub_service_component.update" : "sub_service_component.create",
          ) &&
            isSubserviceModalOpen && (
              <Modal
                isOpen={true}
                onClose={() => {
                  setIsSubserviceModalOpen(false);
                  setSelectedSubId(null);
                  setNewSubData({ name: "", description: "" });
                }}
                title={selectedSubId ? "UPDATE SUB-SERVICE" : "CREATE SUB-SERVICE"}
              >
                <div className={styles.modalContent}>
                  <div className={styles.detailRow}>
                    <label className={styles.fieldLabel}>SUB-SERVICE NAME *</label>
                    <input
                      className={styles.priceInput}
                      style={{ width: "100%" }}
                      value={newSubData.name}
                      onChange={(e) => setNewSubData({ ...newSubData, name: e.target.value })}
                      placeholder="e.g. Standard Ritual"
                    />
                  </div>

                  <div className={styles.detailRow}>
                    <label className={styles.fieldLabel}>DESCRIPTION</label>
                    <RichTextEditor
                      value={newSubData.description}
                      onChange={(html) => setNewSubData({ ...newSubData, description: html })}
                    />
                  </div>

                  <div className={styles.modalFooter}>
                    <button
                      className={styles.backBtn}
                      onClick={() => {
                        setIsSubserviceModalOpen(false);
                        setSelectedSubId(null);
                        setNewSubData({ name: "", description: "" });
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      className={styles.addNewBtn}
                      onClick={() => {
                        if (selectedSubId) {
                          updateSubGlobalMutation.mutate({
                            subId: selectedSubId,
                            payload: newSubData,
                          });
                        } else {
                          createSubMutation.mutate(newSubData);
                        }
                      }}
                      disabled={
                        !newSubData.name ||
                        createSubMutation.isPending ||
                        updateSubGlobalMutation.isPending
                      }
                    >
                      {createSubMutation.isPending || updateSubGlobalMutation.isPending ? (
                        <Loader2 className="gx-spin" size={18} />
                      ) : selectedSubId ? (
                        "Update Sub-service"
                      ) : (
                        "Create Sub-service"
                      )}
                    </button>
                  </div>
                </div>
              </Modal>
            )}

          {/* Service Component Modal */}
          {canAccess("service_component.upsert") && isServiceComponentModalOpen && (
            <Modal
              isOpen={true}
              onClose={() => setIsServiceComponentModalOpen(false)}
              title="MAP SERVICE COMPONENTS"
            >
              <div className={styles.modalContent} style={{ maxWidth: "950px" }}>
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
                            const existing = await fetchServiceComponentsByTier(id, tId);
                            setExistingServiceComponents(existing || []);
                            setTempComponents([
                              {
                                componentId: "",
                                name: "",
                                isRequired: true,
                                items: [],
                                selectedBundleItems: [],
                              },
                            ]);
                          } catch (err) {
                            console.error("Failed to fetch existing mappings:", err);
                            setExistingServiceComponents([]);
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
                {tempComponents.map((comp) => {
                  if (comp.componentId && !fetchedBundleItems[comp.componentId]) {
                    const fullComp = allComponents.find((c) => findId(c) === comp.componentId);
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
                          <label className={styles.fieldLabel}>Select Component</label>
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
                            {allComponents
                              .filter((c) => {
                                const cId = findId(c);
                                if (
                                  existingServiceComponents.some((ec) => {
                                    const ecId =
                                      findId(ec.componentId) || findId(ec.component) || findId(ec);
                                    return String(ecId) === String(cId);
                                  })
                                )
                                  return false;
                                if (
                                  tempComponents.some(
                                    (tc, i) => i !== idx && String(tc.componentId) === String(cId),
                                  )
                                )
                                  return false;
                                return true;
                              })
                              .map((c) => (
                                <option key={findId(c)} value={findId(c)}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </div>
                        <div style={{ width: "220px" }}>
                          <label className={styles.fieldLabel}>Display Name</label>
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
                      </div>

                      {/* Removed the manual items/variants selection for non-bundled products as per user request */}

                      {/* Bundle Items UI - Only for products marked as isBundled */}
                      {comp.componentId &&
                        allComponents.find((c) => findId(c) === comp.componentId)?.isBundled && (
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
                              {(fetchedBundleItems[comp.componentId] || [])
                                .filter((item) => item.isActive !== false)
                                .map((item) => {
                                  console.log("🔍 FETCHED BUNDLE ITEM:", item);
                                  const itemId = findId(item);
                                  const isItemSelected = (comp.selectedBundleItems || []).includes(
                                    itemId,
                                  );
                                  return (
                                    <div
                                      key={itemId}
                                      onClick={() => {
                                        const newComps = [...tempComponents];
                                        const current = newComps[idx].selectedBundleItems || [];
                                        newComps[idx].selectedBundleItems = isItemSelected
                                          ? current.filter((id) => id !== itemId)
                                          : [...current, itemId];
                                        setTempComponents(newComps);
                                      }}
                                      style={{
                                        padding: "6px 12px",
                                        borderRadius: "20px",
                                        fontSize: "12px",
                                        cursor: "pointer",
                                        background: isItemSelected ? "#1089cb" : "#f1f5f9",
                                        color: isItemSelected ? "#fff" : "#475569",
                                        border: "1px solid",
                                        borderColor: isItemSelected ? "#1089cb" : "#cbd5e1",
                                        transition: "all 0.2s",
                                      }}
                                    >
                                      {item.name} {item.price > 0 && `(₹${item.price})`}
                                    </div>
                                  );
                                })}
                              {!(fetchedBundleItems[comp.componentId]?.length > 0) && (
                                <p style={{ fontSize: "11px", color: "#a3aed0" }}>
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
                      const validComponents = tempComponents.filter((c) => c.componentId);
                      if (validComponents.length === 0) {
                        toast.error("Please add at least one component.");
                        return;
                      }

                      const resolvedTierId = resolveTierId(serviceCompTierIds[0], allTiersList);

                      const existingPayloads = existingServiceComponents.map((e) => {
                        const compPayload = {
                          componentId: String(
                            findId(e.componentId) || findId(e.component) || findId(e),
                          ),
                          name: String(e.name || "Component"),
                          isRequired: Boolean(e.isRequired),
                        };
                        if (e.isBundledProduct || (e.items && e.items.length > 0)) {
                          compPayload.items = (e.items || []).map((it) => String(findId(it)));
                        }
                        return compPayload;
                      });

                      const newPayloads = validComponents.map((c) => {
                        const isBundled = Boolean(
                          allComponents.find((ac) => {
                            const acId = ac?._id || ac?.id || ac;
                            return String(acId) === String(c.componentId);
                          })?.isBundled,
                        );

                        // Safely extract IDs from selected items
                        const validItems = [];
                        // We only use selectedBundleItems to avoid re-adding deselected items!
                        const itemsToProcess =
                          c.selectedBundleItems && c.selectedBundleItems.length > 0
                            ? c.selectedBundleItems
                            : c.items || [];

                        itemsToProcess.forEach((item) => {
                          let id = item;
                          if (item && typeof item === "object") {
                            const findId = (item) => {
                              if (!item) return item;
                              if (typeof item === "object") {
                                return (
                                  item.productId?._id ||
                                  item.productId ||
                                  item.itemId?._id ||
                                  item.itemId ||
                                  item.componentItemId ||
                                  item._id ||
                                  item.id
                                );
                              }
                              return item;
                            };
                            id = findId(item);
                          }
                          const idStr = String(id).trim();
                          if (/^[0-9a-fA-F]{24}$/.test(idStr)) {
                            validItems.push(idStr);
                          }
                        });

                        const componentPayload = {
                          componentId: String(c.componentId),
                          name: String(c.name || "Component"),
                          isRequired: Boolean(c.isRequired),
                        };

                        if (isBundled || validItems.length > 0) {
                          componentPayload.items = [...new Set(validItems)];
                        }

                        return componentPayload;
                      });

                      const finalBody = {
                        serviceId: id,
                        tierId: String(resolvedTierId),
                        components: [...existingPayloads, ...newPayloads],
                      };

                      console.log("🚀 FINAL PAYLOAD:", JSON.stringify(finalBody, null, 2));
                      // Validate components before sending
                      const invalidComp = finalBody.components.find(
                        (c) => c.items !== undefined && c.items.length === 0,
                      );
                      if (invalidComp) {
                        toast.error("Bundled components must have at least one item selected.");
                        return;
                      }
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

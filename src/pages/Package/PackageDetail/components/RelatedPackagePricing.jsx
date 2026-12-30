import { usePermission } from "../../../../hooks/usePermission";
import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Search, Loader2, X, Plus, Pencil, Check, Trash2 } from "lucide-react";
import Modal from "../../../../components/UI/Modal/Modal";
import Table from "../../../../components/UI/Table/Table";
import {
  fetchPackageFullDetails,
  bulkSavePackagePricing,
  fetchResolvedPackagePricing,
} from "../../../../services/packageServices";
import { fetchAllTiersForSelection } from "../../../../services/tierServices";
import { fetchAllTaxes } from "../../../../services/taxServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  const val = obj._id || obj.id || obj.serviceId || obj.tierId || obj.locationId || obj;

  if (!val) return null;
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    if (val.$oid) return String(val.$oid);
    if (typeof val.toString === "function") {
      const str = val.toString();
      if (str && str !== "[object Object]") return str;
    }
  }
  return String(val);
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

const RelatedPackagePricing = ({ pkg }) => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const pkgId = findId(pkg);

  // Main UI States
  const [selectedPricingTierId, setSelectedPricingTierId] = useState(null);
  const [selectedPricingLocIds, setSelectedPricingLocIds] = useState([]);
  const [isLocPricingDropdownOpen, setIsLocPricingDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Modal States
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [activeTierId, setActiveTierId] = useState("");
  const [activeLocIds, setActiveLocIds] = useState([]);
  const [isModalLocDropdownOpen, setIsModalLocDropdownOpen] = useState(false);
  const modalDropdownRef = useRef(null);

  // Single cell edit state
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [singleTierId, setSingleTierId] = useState("");
  const [singleServiceId, setSingleServiceId] = useState("");
  const [singleLocId, setSingleLocId] = useState("");
  const [singlePrice, setSinglePrice] = useState("");
  const [singlePriceType, setSinglePriceType] = useState("FIXED");
  const [singleTaxProfileId, setSingleTaxProfileId] = useState("");
  const [singleTaxPriceMode, setSingleTaxPriceMode] = useState("EXCLUSIVE");

  const [prices, setPrices] = useState({}); // { [compositeKey]: price_value }
  const [priceTypes, setPriceTypes] = useState({}); // { [compositeKey]: 'FIXED' | 'DISCOUNT' }
  const [bulkTaxProfiles, setBulkTaxProfiles] = useState({}); // { [compositeKey]: taxProfileId }
  const [bulkTaxModes, setBulkTaxModes] = useState({}); // { [compositeKey]: taxPriceMode }
  const [isSavingBulkPrices, setIsSavingBulkPrices] = useState(false);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsLocPricingDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Close modal dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (modalDropdownRef.current && !modalDropdownRef.current.contains(e.target)) {
        setIsModalLocDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // --- 📡 FETCH DATA ---
  const { data: allTiersRes } = useQuery({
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

  // Fetch full package details containing mappings and pricing
  const { data: packageFullRes, isFetching: isFetchingPricing } = useQuery({
    queryKey: ["packageFullDetails", pkgId],
    queryFn: () => fetchPackageFullDetails(pkgId),
    enabled: !!pkgId,
  });

  const fullPackageData = useMemo(() => {
    const data = packageFullRes?.data || packageFullRes || {};
    return data;
  }, [packageFullRes]);

  // --- 📡 RESOLVE QUERIES: Fetch resolved pricing per tier+location for Tax display ---
  const locsToResolve =
    selectedPricingLocIds.length > 0
      ? selectedPricingLocIds
      : pkg.locations?.map((l) => findId(l)) || [];
  const tiersToResolve = selectedPricingTierId
    ? [selectedPricingTierId]
    : pkg.tiers?.map((t) => resolveTierId(t, allTiersList)) || [];

  // Build all tier+location combos to resolve
  const resolveKeys = useMemo(() => {
    const combos = [];
    tiersToResolve.forEach((tId) => {
      locsToResolve.forEach((lId) => {
        if (tId && lId) combos.push({ tId, lId });
      });
    });
    return combos;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(tiersToResolve), JSON.stringify(locsToResolve)]);

  // Store resolved pricing map: `${tId}_${lId}` => services array
  const [resolvedPricingMap, setResolvedPricingMap] = React.useState({});

  useEffect(() => {
    if (!pkgId || resolveKeys.length === 0) return;
    const fetchAll = async () => {
      const map = {};
      await Promise.all(
        resolveKeys.map(async ({ tId, lId }) => {
          try {
            const res = await fetchResolvedPackagePricing(pkgId, tId, lId);
            const services = res?.services || [];
            map[`${tId}_${lId}`] = services;
          } catch {
            map[`${tId}_${lId}`] = [];
          }
        }),
      );
      setResolvedPricingMap(map);
    };
    fetchAll();
  }, [pkgId, resolveKeys]);

  // Extract mapped services dynamically from package full details mappings object
  const allMappedServices = useMemo(() => {
    if (!fullPackageData) return [];

    const sourceObj = fullPackageData.services || fullPackageData.mappings;
    if (!sourceObj) return [];

    return Object.entries(sourceObj).flatMap(([tId, mapObj]) => {
      const tierObj = pkg.tiers?.find((t) => resolveTierId(t, allTiersList) === tId);
      const tierName = tierObj?.name || tierObj?.tierName || "Tier";

      const services = Array.isArray(mapObj?.services) ? mapObj.services : [];
      return services
        .filter((s) => s.isRelated)
        .map((s) => ({
          ...s,
          tierId: tId,
          tierName: tierName,
        }));
    });
  }, [fullPackageData, pkg.tiers, allTiersList]);

  // Helper: extract existing location price for a service mapping from fullPackageData
  const getPricingFromDoc = useCallback(
    (serviceId, tierId, locId) => {
      if (!fullPackageData) return null;

      // 1. Check in the new "services" structure
      if (fullPackageData.services) {
        const tierObj =
          fullPackageData.services[findId(tierId)] ||
          Object.values(fullPackageData.services).find((p) => findId(p.tierId) === findId(tierId));
        if (tierObj && Array.isArray(tierObj.services)) {
          const sObj = tierObj.services.find((s) => findId(s.serviceId) === findId(serviceId));
          if (sObj && Array.isArray(sObj.pricing)) {
            const lPricing = sObj.pricing.find((p) => findId(p.locationId) === findId(locId));
            if (lPricing) return lPricing;
          }
        }
      }

      // 2. Fallback to older "pricing" structure
      let tierDoc = null;
      if (fullPackageData.pricing) {
        if (Array.isArray(fullPackageData.pricing)) {
          tierDoc = fullPackageData.pricing.find((p) => findId(p.tierId) === findId(tierId));
        } else {
          tierDoc =
            fullPackageData.pricing[findId(tierId)] ||
            Object.values(fullPackageData.pricing).find((p) => findId(p.tierId) === findId(tierId));
        }
      }

      if (!tierDoc) {
        return null;
      }

      if (tierDoc.pricing && Array.isArray(tierDoc.pricing)) {
        const locPricing = tierDoc.pricing.find((lp) => findId(lp.locationId) === findId(locId));
        if (locPricing && locPricing.services && Array.isArray(locPricing.services)) {
          const sPricing = locPricing.services.find(
            (s) => findId(s.serviceId) === findId(serviceId),
          );
          if (sPricing) return sPricing;
        }
      }

      if (
        findId(tierDoc.locationId) === findId(locId) &&
        findId(tierDoc.serviceId) === findId(serviceId)
      ) {
        return {
          fixedPrice: tierDoc.fixedPrice,
          discountPercent: tierDoc.discountPercent,
        };
      }

      return null;
    },
    [fullPackageData],
  );

  // Tiers and Locations are no longer auto-selected, leaving them empty means "All"

  // Sync modal pricing inputs when active tier, active location, or existing pricing changes
  useEffect(() => {
    if (activeLocIds.length > 0 && isPricingModalOpen) {
      const locIdToSync = activeLocIds[0]; // just use the first selected location to populate initial form values

      const initialPrices = {};
      const initialTypes = {};

      allMappedServices.forEach((s) => {
        const sId = findId(s.serviceId) || findId(s);
        const actualTierId = findId(s.tierId);
        const compositeKey = `${actualTierId}_${sId}`;
        const sPricing = getPricingFromDoc(sId, actualTierId, locIdToSync);

        if (sPricing) {
          if (sPricing.fixedPrice !== undefined && sPricing.fixedPrice !== null) {
            initialPrices[compositeKey] = sPricing.fixedPrice;
            initialTypes[compositeKey] = "FIXED";
          } else if (sPricing.discountPercent !== undefined && sPricing.discountPercent !== null) {
            initialPrices[compositeKey] = sPricing.discountPercent;
            initialTypes[compositeKey] = "DISCOUNT";
          }
        } else {
          initialPrices[compositeKey] = "";
          initialTypes[compositeKey] = "FIXED";
        }
      });

      setPrices(initialPrices);
      setPriceTypes(initialTypes);
    }
  }, [
    activeTierId,
    activeLocIds,
    allMappedServices,
    getPricingFromDoc,
    isPricingModalOpen,
    fullPackageData,
  ]);

  // --- 🧬 MUTATIONS ---
  const pricingMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("package_tier_pricing.update")) throw new Error("Access denied");
      return bulkSavePackagePricing(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packageFullDetails", pkgId] });
      setIsPricingModalOpen(false);
      setIsSingleModalOpen(false);
      setPrices({});
      setPriceTypes({});
      setActiveTierId("");
      setActiveLocIds([]);
      setSingleTierId("");
      setSingleServiceId("");
      setSingleLocId("");
      setSinglePrice("");
    },
  });

  // --- ⚙️ EVENT HANDLERS ---
  const handleOpenModal = () => {
    if (!canAccess("package_tier_pricing.update")) {
      toast.error("Access denied");
      return;
    }
    setActiveTierId(selectedPricingTierId || "");
    setActiveLocIds(selectedPricingLocIds.length > 0 ? [...selectedPricingLocIds] : []);
    setIsPricingModalOpen(true);
  };

  const buildPayloadForTier = (tId) => {
    const tierServices = allMappedServices.filter((s) => findId(s.tierId) === findId(tId));
    let existingTierDoc = null;

    // Resolve existing tier pricing doc from fullPackageData pricing structures robustly
    if (fullPackageData) {
      if (Array.isArray(fullPackageData.pricing)) {
        existingTierDoc = fullPackageData.pricing.find((p) => findId(p.tierId) === findId(tId));
      } else if (fullPackageData.pricing) {
        existingTierDoc =
          fullPackageData.pricing[findId(tId)] ||
          Object.values(fullPackageData.pricing).find((p) => findId(p.tierId) === findId(tId));
      }
      if (!existingTierDoc && fullPackageData.services) {
        const tierObj =
          fullPackageData.services[findId(tId)] ||
          Object.values(fullPackageData.services).find((p) => findId(p.tierId) === findId(tId));
        if (tierObj && tierObj._id) {
          existingTierDoc = tierObj;
        }
      }
    }

    const locMap = {};

    // 1. Build a locMap of existing prices for this tier
    if (fullPackageData && fullPackageData.services) {
      const tierObj =
        fullPackageData.services[findId(tId)] ||
        Object.values(fullPackageData.services).find((p) => findId(p.tierId) === findId(tId));
      if (tierObj && Array.isArray(tierObj.services)) {
        tierObj.services.forEach((s) => {
          const sId = findId(s.serviceId);
          if (Array.isArray(s.pricing)) {
            s.pricing.forEach((p) => {
              const lId = findId(p.locationId);
              if (!locMap[lId]) locMap[lId] = {};

              const item = { serviceId: sId };
              if (p._id) item._id = findId(p._id);
              if (p.fixedPrice !== undefined && p.fixedPrice !== null)
                item.fixedPrice = p.fixedPrice;
              if (p.discountPercent !== undefined && p.discountPercent !== null)
                item.discountPercent = p.discountPercent;
              item.taxProfileId =
                findId(p.tax?.taxProfileId || p.taxProfileId) || defaultTaxProfileId;
              item.taxPriceMode = p.tax?.priceMode || p.taxPriceMode || "EXCLUSIVE";

              locMap[lId][sId] = item;
            });
          }
        });
      }
    } else if (existingTierDoc && Array.isArray(existingTierDoc.pricing)) {
      existingTierDoc.pricing.forEach((lp) => {
        const lId = findId(lp.locationId);
        if (!locMap[lId]) locMap[lId] = {};
        if (Array.isArray(lp.services)) {
          lp.services.forEach((s) => {
            const sId = findId(s.serviceId);
            const item = { serviceId: sId };
            if (s._id) item._id = findId(s._id);
            if (s.fixedPrice !== undefined && s.fixedPrice !== null) item.fixedPrice = s.fixedPrice;
            if (s.discountPercent !== undefined && s.discountPercent !== null)
              item.discountPercent = s.discountPercent;
            item.taxProfileId =
              findId(s.tax?.taxProfileId || s.taxProfileId) || defaultTaxProfileId;
            item.taxPriceMode = s.tax?.priceMode || s.taxPriceMode || "EXCLUSIVE";
            locMap[lId][sId] = item;
          });
        }
      });
    }

    // 2. Override with modal inputs for activeLocIds
    const newServicesArray = [];

    activeLocIds.forEach((locId) => {
      if (!locMap[locId]) locMap[locId] = {};

      tierServices.forEach((s) => {
        const sId = findId(s.serviceId) || findId(s);
        const compositeKey = `${findId(tId)}_${sId}`;
        const val = Number(prices[compositeKey]);
        const type = priceTypes[compositeKey] || "FIXED";

        if (prices[compositeKey] !== "" && prices[compositeKey] !== undefined && !isNaN(val)) {
          const existingItem = locMap[locId][sId] || {};
          const item = { serviceId: sId };
          if (existingItem._id) item._id = existingItem._id;

          if (type === "FIXED") item.fixedPrice = val;
          else item.discountPercent = val;

          item.taxProfileId =
            bulkTaxProfiles[compositeKey] || existingItem.taxProfileId || defaultTaxProfileId;
          item.taxPriceMode =
            bulkTaxModes[compositeKey] || existingItem.taxPriceMode || "EXCLUSIVE";

          locMap[locId][sId] = item;
          newServicesArray.push(item);
        } else {
          // Empty input means user wants to clear the price for this location
          delete locMap[locId][sId];
        }
      });
    });

    // 3. Convert locMap back to array format
    const newPricingArray = Object.entries(locMap)
      .map(([locId, sMap]) => {
        const services = Object.values(sMap);
        return { locationId: locId, services };
      })
      .filter((item) => item.services.length > 0);

    const payload = {
      packageId: pkgId,
      tierId: tId,
      pricing: newPricingArray,
    };

    if (existingTierDoc && existingTierDoc._id) {
      payload._id = findId(existingTierDoc._id);
    }

    return { payload, newServicesArray };
  };

  const handleSavePricing = async () => {
    if (!canAccess("package_tier_pricing.update")) {
      toast.error("Access denied");
      return;
    }
    if (activeLocIds.length === 0) return toast.error("Please select at least one Location.");

    const targetTiers = activeTierId
      ? [activeTierId]
      : [...new Set(allMappedServices.map((s) => findId(s.tierId)))];

    const payloads = [];

    for (const tId of targetTiers) {
      const { payload, newServicesArray } = buildPayloadForTier(tId);

      const invalidDiscounts = newServicesArray.filter(
        (s) => s.discountPercent !== undefined && s.discountPercent > 100,
      );
      if (invalidDiscounts.length > 0) {
        return toast.error("Discount cannot exceed 100%.");
      }

      // Check if there are any actual services with prices
      const hasPrices = payload.pricing.some((locPricing) => locPricing.services.length > 0);

      if (hasPrices) {
        payloads.push(payload);
      }
    }

    if (payloads.length === 0) {
      return toast.error("At least one service must have a price. You cannot leave prices empty.");
    }

    setIsSavingBulkPrices(true);
    const tid = toast.loading("Updating package pricing...");

    try {
      // Call API sequentially to avoid VersionError / concurrent modification on the same parent package
      for (const p of payloads) {
        console.log("Saving Package Pricing Payload:", JSON.stringify(p, null, 2));
        await bulkSavePackagePricing(p, false, false);
      }
      toast.success("Package pricing updated successfully!", { id: tid });

      queryClient.invalidateQueries({ queryKey: ["packageFullDetails", pkgId] });
      setIsPricingModalOpen(false);
      setPrices({});
      setPriceTypes({});
      setActiveTierId("");
      setActiveLocIds([]);
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || "Failed to update pricing";
      console.error("Save pricing error detail:", err.response?.data || err);
      toast.error(errMsg, { id: tid });
    } finally {
      setIsSavingBulkPrices(false);
    }
  };

  // --- 📊 PRICING DATA COMPILER FOR DISPLAY ---
  const displayPricingData = useMemo(() => {
    const rows = [];

    // Determine which tiers to show
    let tierServices = [];
    if (selectedPricingTierId) {
      tierServices = allMappedServices.filter(
        (s) => findId(s.tierId) === findId(selectedPricingTierId),
      );
    } else {
      tierServices = allMappedServices; // show all
    }

    // Determine which locations to show
    let locsToIterate = [];
    if (selectedPricingLocIds.length > 0) {
      locsToIterate = pkg.locations?.filter((l) => selectedPricingLocIds.includes(findId(l))) || [];
    } else {
      locsToIterate = pkg.locations || []; // show all
    }

    locsToIterate.forEach((locObj) => {
      const locId = findId(locObj);
      const locName = locObj?.name || locObj?.cityName || "Location";

      tierServices.forEach((s) => {
        const sId = findId(s.serviceId) || findId(s);
        const tId = findId(s.tierId);

        // Try resolved pricing first (has taxConfiguration)
        const resolvedServices = resolvedPricingMap[`${tId}_${locId}`] || [];
        const resolvedService = resolvedServices.find((rs) => findId(rs.serviceId) === sId);

        // Fallback to fullPackageData for price string
        const sPricing = getPricingFromDoc(sId, tId, locId);

        let pricingStr = "—";
        const priceSource = resolvedService || sPricing;
        if (priceSource) {
          if (priceSource.fixedPrice !== undefined && priceSource.fixedPrice !== null) {
            pricingStr = `Fixed Price: ₹${priceSource.fixedPrice}`;
          } else if (
            priceSource.discountPercent !== undefined &&
            priceSource.discountPercent !== null
          ) {
            pricingStr = `Discount: ${priceSource.discountPercent}%`;
          }
        }

        rows.push({
          id: `${tId}-${locId}-${sId}`,
          tierId: tId,
          tierName: s.tierName,
          serviceId: sId,
          locationId: locId,
          serviceName: s.name,
          locationName: locName,
          pricingDetail: pricingStr,
          rawPricing: resolvedService || sPricing || null,
        });
      });
    });

    return rows;
  }, [
    selectedPricingTierId,
    selectedPricingLocIds,
    allMappedServices,
    getPricingFromDoc,
    pkg.locations,
    resolvedPricingMap,
  ]);

  const handleOpenSingleEdit = (tId, sId, locId, existingPricing) => {
    if (!canAccess("package_tier_pricing.update")) {
      toast.error("Access denied");
      return;
    }
    setSingleTierId(tId);
    setSingleServiceId(sId);
    setSingleLocId(locId);
    if (existingPricing) {
      if (existingPricing.fixedPrice != null) {
        setSinglePrice(existingPricing.fixedPrice);
        setSinglePriceType("FIXED");
      } else if (existingPricing.discountPercent != null) {
        setSinglePrice(existingPricing.discountPercent);
        setSinglePriceType("DISCOUNT");
      }
      // Handle taxConfiguration (resolve API) or flat taxProfileId fields
      const taxCfg = existingPricing.taxConfiguration;
      const taxProfileId =
        findId(
          taxCfg?.taxProfile?._id ||
            taxCfg?.taxProfile ||
            existingPricing.tax?.taxProfileId ||
            existingPricing.taxProfileId,
        ) || defaultTaxProfileId;
      const taxPriceMode =
        taxCfg?.taxPriceMode ||
        existingPricing.tax?.priceMode ||
        existingPricing.taxPriceMode ||
        "EXCLUSIVE";
      setSingleTaxProfileId(taxProfileId);
      setSingleTaxPriceMode(taxPriceMode);
    } else {
      setSinglePrice("");
      setSinglePriceType("FIXED");
      setSingleTaxProfileId(defaultTaxProfileId);
      setSingleTaxPriceMode("EXCLUSIVE");
    }
    setIsSingleModalOpen(true);
  };

  const handleSaveSinglePricing = () => {
    if (!canAccess("package_tier_pricing.update")) {
      toast.error("Access denied");
      return;
    }
    if (!singlePrice || isNaN(Number(singlePrice))) return toast.error("Enter a valid price.");
    if (singlePriceType === "DISCOUNT" && Number(singlePrice) > 100)
      return toast.error("Discount cannot exceed 100%.");

    // Build payload to update only the specific service in the specific location for the selected tier
    const payload = buildPayloadForCell(singleTierId, singleLocId, singleServiceId, {
      [singlePriceType === "FIXED" ? "fixedPrice" : "discountPercent"]: Number(singlePrice),
      taxProfileId: singleTaxProfileId || defaultTaxProfileId,
      taxPriceMode: singleTaxPriceMode || "EXCLUSIVE",
    });

    pricingMutation.mutate(payload);
  };

  // Helper to construct the payload when editing/deleting a single cell
  const buildPayloadForCell = (tierId, locIdToChange, serviceIdToChange, newValue) => {
    let existingTierDoc = null;

    // Resolve existing tier pricing doc from fullPackageData pricing structures robustly
    if (fullPackageData) {
      if (Array.isArray(fullPackageData.pricing)) {
        existingTierDoc = fullPackageData.pricing.find((p) => findId(p.tierId) === findId(tierId));
      } else if (fullPackageData.pricing) {
        existingTierDoc =
          fullPackageData.pricing[findId(tierId)] ||
          Object.values(fullPackageData.pricing).find((p) => findId(p.tierId) === findId(tierId));
      }
      if (!existingTierDoc && fullPackageData.services) {
        const tierObj =
          fullPackageData.services[findId(tierId)] ||
          Object.values(fullPackageData.services).find((p) => findId(p.tierId) === findId(tierId));
        if (tierObj && tierObj._id) {
          existingTierDoc = tierObj;
        }
      }
    }

    let existingPricingArray = [];

    if (fullPackageData && fullPackageData.services) {
      const tierObj =
        fullPackageData.services[findId(tierId)] ||
        Object.values(fullPackageData.services).find((p) => findId(p.tierId) === findId(tierId));
      if (tierObj && Array.isArray(tierObj.services)) {
        const locMap = {};
        tierObj.services.forEach((s) => {
          const sId = findId(s.serviceId);
          if (Array.isArray(s.pricing)) {
            s.pricing.forEach((p) => {
              const lId = findId(p.locationId);
              if (!locMap[lId]) locMap[lId] = [];
              const item = { serviceId: sId };
              if (p._id) item._id = findId(p._id);
              if (p.fixedPrice != null) item.fixedPrice = p.fixedPrice;
              if (p.discountPercent != null) item.discountPercent = p.discountPercent;
              item.taxProfileId =
                findId(p.tax?.taxProfileId || p.taxProfileId) || defaultTaxProfileId;
              item.taxPriceMode = p.tax?.priceMode || p.taxPriceMode || "EXCLUSIVE";
              locMap[lId].push(item);
            });
          }
        });
        existingPricingArray = Object.keys(locMap).map((lId) => ({
          locationId: lId,
          services: locMap[lId],
        }));
      }
    } else if (existingTierDoc && Array.isArray(existingTierDoc.pricing)) {
      existingPricingArray = existingTierDoc.pricing;
    }

    const newPricingArray = pkg.locations
      .map((loc) => {
        const currentLocId = findId(loc);
        let existingLocPricing = existingPricingArray.find(
          (lp) => findId(lp.locationId) === currentLocId,
        );
        let servicesForLoc =
          existingLocPricing && Array.isArray(existingLocPricing.services)
            ? [...existingLocPricing.services]
            : [];

        if (currentLocId === locIdToChange) {
          // We are modifying this location
          const serviceIndex = servicesForLoc.findIndex(
            (s) => findId(s.serviceId) === serviceIdToChange,
          );
          if (newValue === null) {
            // Delete
            if (serviceIndex > -1) servicesForLoc.splice(serviceIndex, 1);
          } else {
            // Update or Add
            const existingItem = serviceIndex > -1 ? servicesForLoc[serviceIndex] : {};
            const newItem = { serviceId: serviceIdToChange, ...newValue };
            if (existingItem._id) newItem._id = existingItem._id;

            if (serviceIndex > -1) {
              servicesForLoc[serviceIndex] = newItem;
            } else {
              servicesForLoc.push(newItem);
            }
          }
        }

        if (servicesForLoc.length > 0) {
          return { locationId: currentLocId, services: servicesForLoc };
        }
        return null;
      })
      .filter((item) => item !== null);

    const payload = {
      packageId: pkgId,
      tierId: tierId,
      pricing: newPricingArray,
    };

    if (existingTierDoc && existingTierDoc._id) {
      payload._id = findId(existingTierDoc._id);
    }

    return payload;
  };

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.subSectionHeader}>
        <h3 className={styles.subSectionTitle}>Related Service Pricing</h3>
        <button
          disabled={!canAccess("package_tier_pricing.update")}
          className={styles.addNewBtn}
          onClick={handleOpenModal}
        >
          <PlusCircle size={16} /> Add / Update Pricing
        </button>
      </div>

      {/* Tier & Location Selector Row */}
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
            style={{ marginBottom: "8px", fontSize: "12px", color: "#718096", display: "block" }}
          >
            1. SELECT TIER
          </label>
          <select
            className={styles.priceInput}
            style={{ width: "100%", height: "42px", borderRadius: "10px", fontSize: "14px" }}
            value={selectedPricingTierId || ""}
            onChange={(e) => setSelectedPricingTierId(e.target.value)}
          >
            <option value="">All Tiers</option>
            {pkg.tiers?.map((t) => {
              const actualTierId = resolveTierId(t, allTiersList);
              return (
                <option key={findId(t)} value={actualTierId}>
                  {t.name || t.tierName || "Tier"}
                </option>
              );
            })}
          </select>
        </div>

        {/* Location Dropdown Selector */}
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
              style={{ marginBottom: 0, fontSize: "12px", color: "#718096" }}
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
                if (selectedPricingLocIds.length === (pkg.locations || []).length) {
                  setSelectedPricingLocIds([]);
                } else {
                  setSelectedPricingLocIds((pkg.locations || []).map((l) => findId(l)));
                }
              }}
            >
              {selectedPricingLocIds.length === (pkg.locations || []).length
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
                border: isLocPricingDropdownOpen ? "1px solid #1089cb" : "1px solid #e2e8f0",
              }}
              onClick={() => setIsLocPricingDropdownOpen(!isLocPricingDropdownOpen)}
            >
              {selectedPricingLocIds.length === 0 ? (
                <span style={{ color: "#94a3b8" }}>All Locations</span>
              ) : (
                selectedPricingLocIds.map((locId) => {
                  const loc = pkg.locations?.find((l) => findId(l) === locId);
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
                          setSelectedPricingLocIds((prev) => prev.filter((p) => p !== locId));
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
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>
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
                {pkg.locations?.map((loc) => {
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
                          prev.includes(locId) ? prev.filter((p) => p !== locId) : [...prev, locId],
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

      {/* Single Pricing Edit Modal */}
      <Modal
        isOpen={canAccess("package_tier_pricing.update") && isSingleModalOpen}
        onClose={() => setIsSingleModalOpen(false)}
        title="Edit Pricing"
        size="md"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "8px 0" }}>
          <div style={{ display: "flex", gap: "12px", alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}>
              <label
                className={styles.fieldLabel}
                style={{
                  marginBottom: "6px",
                  display: "block",
                  fontSize: "12px",
                  color: "#718096",
                }}
              >
                Type
              </label>
              <select
                className={styles.priceInput}
                style={{
                  width: "100%",
                  height: "40px",
                  padding: "8px",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                }}
                value={singlePriceType}
                onChange={(e) => setSinglePriceType(e.target.value)}
              >
                <option value="FIXED">Fixed Price (₹)</option>
                <option value="DISCOUNT">Discount (%)</option>
              </select>
            </div>
            <div style={{ flex: 1, position: "relative" }}>
              <label
                className={styles.fieldLabel}
                style={{
                  marginBottom: "6px",
                  display: "block",
                  fontSize: "12px",
                  color: "#718096",
                }}
              >
                Value {singlePriceType === "FIXED" ? "(₹)" : "(%)"}
              </label>
              <input
                type="number"
                className={styles.priceInput}
                placeholder={singlePriceType === "FIXED" ? "e.g. 5000" : "e.g. 10"}
                value={singlePrice}
                onChange={(e) => setSinglePrice(e.target.value)}
                style={{
                  width: "100%",
                  height: "40px",
                  padding: "8px",
                  borderRadius: "8px",
                  border:
                    singlePriceType === "DISCOUNT" && Number(singlePrice) > 100
                      ? "1px solid #ef4444"
                      : "1px solid #e2e8f0",
                }}
              />
              {singlePriceType === "DISCOUNT" && Number(singlePrice) > 100 && (
                <span
                  style={{
                    position: "absolute",
                    bottom: "-16px",
                    right: "2px",
                    color: "#ef4444",
                    fontSize: "10px",
                  }}
                >
                  Max 100 allowed
                </span>
              )}
            </div>
          </div>
          <div style={{ display: "flex", gap: "12px", alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}>
              <label
                className={styles.fieldLabel}
                style={{
                  marginBottom: "6px",
                  display: "block",
                  fontSize: "12px",
                  color: "#718096",
                }}
              >
                Tax Profile
              </label>
              <select
                className={styles.priceInput}
                style={{
                  width: "100%",
                  height: "40px",
                  padding: "8px",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                }}
                value={singleTaxProfileId}
                onChange={(e) => setSingleTaxProfileId(e.target.value)}
              >
                {(taxesList || []).map((tax) => (
                  <option key={findId(tax)} value={findId(tax)}>
                    {tax.name}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label
                className={styles.fieldLabel}
                style={{
                  marginBottom: "6px",
                  display: "block",
                  fontSize: "12px",
                  color: "#718096",
                }}
              >
                Tax Mode
              </label>
              <select
                className={styles.priceInput}
                style={{
                  width: "100%",
                  height: "40px",
                  padding: "8px",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                }}
                value={singleTaxPriceMode}
                onChange={(e) => setSingleTaxPriceMode(e.target.value)}
              >
                <option value="EXCLUSIVE">EXCLUSIVE</option>
                <option value="INCLUSIVE">INCLUSIVE</option>
              </select>
            </div>
          </div>
          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "16px" }}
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
                <Loader2 size={16} className={styles.spin} />
              ) : (
                <Check size={16} />
              )}
              Save
            </button>
          </div>
        </div>
      </Modal>

      {/* Main Pricing Display Table */}
      {displayPricingData.length > 0 ? (
        <Table
          loading={isFetchingPricing}
          columns={[
            {
              header: "Service",
              key: "serviceName",
              render: (row) => (
                <span style={{ fontWeight: 600, color: "#1e293b" }}>{row.serviceName}</span>
              ),
            },
            {
              header: "Tier",
              key: "tierName",
              render: (row) => <span style={{ color: "#475569" }}>{row.tierName}</span>,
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
                const taxCfg = row.rawPricing?.taxConfiguration;
                const taxProfileId =
                  findId(taxCfg?.taxProfile?._id || taxCfg?.taxProfile) ||
                  findId(row.rawPricing?.tax?.taxProfileId) ||
                  findId(row.rawPricing?.taxProfileId);
                const taxMode =
                  taxCfg?.taxPriceMode ||
                  row.rawPricing?.tax?.priceMode ||
                  row.rawPricing?.taxPriceMode;
                const taxName =
                  taxCfg?.taxProfile?.name ||
                  row.rawPricing?.tax?.profileName ||
                  taxesList?.find((t) => findId(t) === taxProfileId)?.name ||
                  "—";

                if (!taxProfileId) return <span style={{ color: "#a3aed0" }}>—</span>;
                return (
                  <span style={{ fontSize: "12px", color: "#475569" }}>
                    {taxName} ({taxMode})
                  </span>
                );
              },
            },
            {
              header: "Action",
              key: "actions",
              render: (row) => (
                <div style={{ display: "flex", gap: "12px" }}>
                  {row.rawPricing && (
                    <>
                      <button
                        disabled={!canAccess("package_tier_pricing.update")}
                        onClick={() =>
                          handleOpenSingleEdit(
                            row.tierId,
                            row.serviceId,
                            row.locationId,
                            row.rawPricing,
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
          <p>No pricing details found. Check your mapped services.</p>
        </div>
      )}

      {/* Pricing Input Modal Popup */}
      {canAccess("package_tier_pricing.update") && isPricingModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsPricingModalOpen(false)}
          title="Add / Update Services Pricing"
        >
          <div
            className={styles.modalContent}
            style={{ padding: "24px", minWidth: "520px", maxHeight: "80vh", overflowY: "auto" }}
          >
            {/* Modal Tier Selection */}
            <label
              className={styles.fieldLabel}
              style={{ display: "block", marginBottom: "6px", fontSize: "12px", color: "#718096" }}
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
              value={activeTierId}
              onChange={(e) => setActiveTierId(e.target.value)}
            >
              <option value="">All Tiers</option>
              {pkg.tiers?.map((t) => {
                const actualTierId = resolveTierId(t, allTiersList);
                return (
                  <option key={findId(t)} value={actualTierId}>
                    {t.name || t.tierName || "Tier"}
                  </option>
                );
              })}
            </select>

            {/* Modal Location Selection */}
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
                  style={{ marginBottom: 0, fontSize: "12px", color: "#718096" }}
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
                    if (activeLocIds.length === (pkg.locations || []).length) {
                      setActiveLocIds([]);
                    } else {
                      setActiveLocIds((pkg.locations || []).map((l) => findId(l)));
                    }
                  }}
                >
                  {activeLocIds.length === (pkg.locations || []).length
                    ? "Deselect All"
                    : "Select All"}
                </button>
              </div>
              <div style={{ position: "relative", marginBottom: "24px" }} ref={modalDropdownRef}>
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
                  {activeLocIds.length === 0 ? (
                    <span style={{ color: "#94a3b8" }}>Select Locations...</span>
                  ) : (
                    activeLocIds.map((locId) => {
                      const loc = pkg.locations?.find((l) => findId(l) === locId);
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
                              setActiveLocIds((prev) => prev.filter((p) => p !== locId));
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
                      <span style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>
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
                    {pkg.locations?.map((loc) => {
                      const locId = findId(loc);
                      const isSelected = activeLocIds.includes(locId);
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
                            setActiveLocIds((prev) =>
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

            {/* Services pricing input rows */}
            {activeLocIds.length > 0 ? (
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
                  SET SERVICES PRICING
                </label>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "16px",
                    marginBottom: "24px",
                  }}
                >
                  {allMappedServices
                    .filter((s) => !activeTierId || findId(s.tierId) === findId(activeTierId))
                    .map((s) => {
                      const sId = findId(s.serviceId) || findId(s);
                      const actualTierId = findId(s.tierId);
                      const compositeKey = `${actualTierId}_${sId}`;
                      const activeType = priceTypes[compositeKey] || "FIXED";

                      // Determine Tier Name for badge
                      const tierName = !activeTierId
                        ? allTiersList.find((t) => findId(t) === actualTierId)?.name || "Tier"
                        : null;

                      return (
                        <div
                          key={sId}
                          style={{
                            background: "#f8fafc",
                            borderRadius: "10px",
                            padding: "12px 14px",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "12px",
                              flexWrap: "wrap",
                              marginBottom: "8px",
                            }}
                          >
                            <div>
                              <span
                                style={{
                                  fontWeight: 600,
                                  color: "#1e293b",
                                  fontSize: "13px",
                                  flex: 1,
                                }}
                              >
                                {s.name}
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
                            </div>

                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                flexShrink: 0,
                              }}
                            >
                              <select
                                className={styles.priceInput}
                                style={{
                                  width: "130px",
                                  height: "36px",
                                  padding: "6px 8px",
                                  fontSize: "12px",
                                  borderRadius: "6px",
                                }}
                                value={activeType}
                                onChange={(e) =>
                                  setPriceTypes((prev) => ({
                                    ...prev,
                                    [compositeKey]: e.target.value,
                                  }))
                                }
                              >
                                <option value="FIXED">Fixed Price</option>
                                <option value="DISCOUNT">Discount (%)</option>
                              </select>

                              <div
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "2px",
                                  alignItems: "flex-end",
                                  position: "relative",
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                                  <span
                                    style={{ color: "#94a3b8", fontWeight: 600, fontSize: "13px" }}
                                  >
                                    {activeType === "FIXED" ? "₹" : "%"}
                                  </span>
                                  <input
                                    type="number"
                                    className={styles.priceInput}
                                    style={{
                                      width: "100px",
                                      padding: "6px 8px",
                                      fontSize: "13px",
                                      borderRadius: "6px",
                                      height: "36px",
                                      border:
                                        activeType === "DISCOUNT" &&
                                        Number(prices[compositeKey]) > 100
                                          ? "1px solid #ef4444"
                                          : "1px solid #e2e8f0",
                                    }}
                                    value={
                                      prices[compositeKey] !== undefined ? prices[compositeKey] : ""
                                    }
                                    onChange={(e) =>
                                      setPrices((prev) => ({
                                        ...prev,
                                        [compositeKey]: e.target.value,
                                      }))
                                    }
                                    placeholder="0"
                                    min="0"
                                  />
                                </div>
                                {activeType === "DISCOUNT" &&
                                  Number(prices[compositeKey]) > 100 && (
                                    <span
                                      style={{
                                        position: "absolute",
                                        bottom: "-14px",
                                        right: "2px",
                                        color: "#ef4444",
                                        fontSize: "10px",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      Max 100 allowed
                                    </span>
                                  )}
                              </div>
                            </div>
                          </div>

                          <div
                            style={{
                              display: "flex",
                              gap: "12px",
                              alignItems: "center",
                              borderTop: "1px dashed #e2e8f0",
                              paddingTop: "8px",
                              marginTop: "8px",
                            }}
                          >
                            <div
                              style={{ flex: 1, display: "flex", alignItems: "center", gap: "8px" }}
                            >
                              <label
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 600,
                                  color: "#64748b",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                Tax Profile:
                              </label>
                              <select
                                className={styles.priceInput}
                                style={{
                                  width: "100%",
                                  height: "32px",
                                  padding: "4px 8px",
                                  fontSize: "12px",
                                  borderRadius: "6px",
                                }}
                                value={bulkTaxProfiles[compositeKey] || ""}
                                onChange={(e) =>
                                  setBulkTaxProfiles((prev) => ({
                                    ...prev,
                                    [compositeKey]: e.target.value,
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
                            <div
                              style={{ flex: 1, display: "flex", alignItems: "center", gap: "8px" }}
                            >
                              <label
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 600,
                                  color: "#64748b",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                Tax Mode:
                              </label>
                              <select
                                className={styles.priceInput}
                                style={{
                                  width: "100%",
                                  height: "32px",
                                  padding: "4px 8px",
                                  fontSize: "12px",
                                  borderRadius: "6px",
                                }}
                                value={bulkTaxModes[compositeKey] || "EXCLUSIVE"}
                                onChange={(e) =>
                                  setBulkTaxModes((prev) => ({
                                    ...prev,
                                    [compositeKey]: e.target.value,
                                  }))
                                }
                              >
                                <option value="EXCLUSIVE">EXCLUSIVE</option>
                                <option value="INCLUSIVE">INCLUSIVE</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  {allMappedServices.filter(
                    (s) => !activeTierId || findId(s.tierId) === findId(activeTierId),
                  ).length === 0 && (
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#a3aed0",
                        fontStyle: "italic",
                        textAlign: "center",
                        padding: "12px",
                      }}
                    >
                      No services mapped to this tier. Please map services first.
                    </p>
                  )}
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                  <button
                    className={styles.modalCancelBtn}
                    onClick={() => setIsPricingModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className={styles.addNewBtn}
                    disabled={isSavingBulkPrices}
                    onClick={handleSavePricing}
                  >
                    {isSavingBulkPrices ? (
                      <Loader2 className="gx-spin" size={18} />
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div
                style={{ textAlign: "center", padding: "24px", color: "#cbd5e1", fontSize: "13px" }}
              >
                Select a Tier and Location above to set pricing.
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};

export default RelatedPackagePricing;

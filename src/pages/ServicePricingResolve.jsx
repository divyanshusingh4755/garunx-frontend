import React, { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchServiceFullPricing,
  bulkUpdateServicePricing,
  fetchServiceComponentsByTier,
  fetchServiceDetail,
} from "../services/serviceServices";
import { fetchAllTiersForSelection } from "../services/tierServices";
import { findId } from "../utils/helpers";
import Modal from "../components/UI/Modal/Modal";
import { toast } from "react-hot-toast";
import styles from "./servicePricingResolve.module.css";

const resolveTierId = (t, allTiersList) => {
  const id = findId(t);
  if (!id) return null;
  if (id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) return id;
  const normalizedId = String(id).toLowerCase();
  const found = allTiersList?.find(
    (at) =>
      (at.name || "").toLowerCase() === normalizedId ||
      (at.tierName || "").toLowerCase() === normalizedId,
  );
  return findId(found) || id;
};

const ServicePricingResolve = () => {
  const query = useLocation().search;
  const params = new URLSearchParams(query);
  const serviceId = params.get("serviceId");
  const queryClient = useQueryClient();

  // Selected State
  const [tierSelection, setTierSelection] = useState(null);
  const [locationSelection, setLocationSelection] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCompId, setSelectedCompId] = useState("");
  const [priceInputState, setPriceInputState] = useState({
    componentId: "",
    value: "",
  });

  // 1. Fetch Service Details (to get tiers and locations)
  const { data: serviceDetailRes, isLoading: isServiceLoading } = useQuery({
    queryKey: ["serviceDetail", serviceId],
    queryFn: () => fetchServiceDetail(serviceId),
    enabled: !!serviceId,
  });
  const serviceData = serviceDetailRes?.data || serviceDetailRes || {};

  // 2. Fetch All Tiers (to resolve IDs)
  const { data: allTiersRes } = useQuery({
    queryKey: ["tiers", "selection"],
    queryFn: fetchAllTiersForSelection,
    staleTime: 60 * 1000,
  });
  const allTiersList = useMemo(() => allTiersRes?.data || allTiersRes || [], [allTiersRes]);

  // 3. Fetch Full Pricing
  const { data: fullPricingRes, isLoading: isPricingLoading } = useQuery({
    queryKey: ["serviceFullPricing", serviceId],
    queryFn: () => fetchServiceFullPricing(serviceId),
    enabled: !!serviceId,
  });
  const fullPricingData = fullPricingRes?.data || fullPricingRes || {};

  const defaultTierId = useMemo(
    () =>
      serviceData.tiers?.length > 0 && allTiersList.length > 0
        ? resolveTierId(serviceData.tiers[0], allTiersList) || ""
        : "",
    [serviceData.tiers, allTiersList],
  );
  const defaultLocId = serviceData.locations?.length ? findId(serviceData.locations[0]) || "" : "";
  const selectedTierId = tierSelection?.serviceId === serviceId ? tierSelection.id : defaultTierId;
  const selectedLocId =
    locationSelection?.serviceId === serviceId ? locationSelection.id : defaultLocId;

  // Fetch components for selected tier to populate dropdown in modal
  const { data: tierComponentsRes } = useQuery({
    queryKey: ["tierComponents", serviceId, selectedTierId],
    queryFn: () => fetchServiceComponentsByTier(serviceId, selectedTierId),
    enabled: !!serviceId && !!selectedTierId,
  });
  const allTierComponents = tierComponentsRes?.data || tierComponentsRes || [];

  // Extract components and pricing for selected tier & location
  const tierGroup = fullPricingData.components?.[selectedTierId]?.components || [];
  const currentComponents = [];
  tierGroup.forEach((c) => {
    const compId = findId(c.componentId);
    const locPricing = (c.pricing || []).find((p) => findId(p.locationId) === selectedLocId);
    if (locPricing && locPricing.price != null) {
      currentComponents.push({
        componentId: compId,
        price: locPricing.price,
        name: c.name || compId,
      });
    }
  });

  const priceInput = priceInputState.componentId === selectedCompId ? priceInputState.value : "";

  const handleComponentSelect = (componentId) => {
    setSelectedCompId(componentId);
    const existing = currentComponents.find((component) => component.componentId === componentId);
    setPriceInputState({
      componentId,
      value: existing ? String(existing.price) : "",
    });
  };

  const addPricingMutation = useMutation({
    mutationFn: (payload) => bulkUpdateServicePricing(payload),
    onSuccess: () => {
      toast.success("Pricing updated");
      setIsModalOpen(false);
      handleComponentSelect("");
      queryClient.invalidateQueries({ queryKey: ["serviceFullPricing", serviceId] });
    },
    onError: (err) => toast.error(err.message || "Failed to update pricing"),
  });

  const handleUpdatePricing = () => {
    if (!selectedCompId || !priceInput) {
      toast.error("Select component and price");
      return;
    }

    const locCompMap = {};
    tierGroup.forEach((comp) => {
      const cId = findId(comp.componentId);
      (comp.pricing || []).forEach((p) => {
        const lId = findId(p.locationId);
        if (!locCompMap[lId]) locCompMap[lId] = {};
        locCompMap[lId][cId] = Number(p.price);
      });
    });

    if (!locCompMap[selectedLocId]) locCompMap[selectedLocId] = {};
    locCompMap[selectedLocId][selectedCompId] = Number(priceInput);

    const pricingArray = Object.entries(locCompMap).map(([lId, compMap]) => {
      const components = Object.entries(compMap).map(([cId, price]) => ({
        componentId: cId,
        price,
      }));
      return { locationId: lId, components };
    });

    addPricingMutation.mutate({
      serviceId,
      tierId: selectedTierId,
      pricing: pricingArray,
    });
  };

  const handleDeletePricing = (compId) => {
    const locCompMap = {};
    tierGroup.forEach((comp) => {
      const cId = findId(comp.componentId);
      (comp.pricing || []).forEach((p) => {
        const lId = findId(p.locationId);
        if (!locCompMap[lId]) locCompMap[lId] = {};
        locCompMap[lId][cId] = Number(p.price);
      });
    });

    if (locCompMap[selectedLocId]) {
      delete locCompMap[selectedLocId][compId];
    }

    const pricingArray = Object.entries(locCompMap).map(([lId, compMap]) => {
      const components = Object.entries(compMap).map(([cId, price]) => ({
        componentId: cId,
        price,
      }));
      return { locationId: lId, components };
    });

    addPricingMutation.mutate({
      serviceId,
      tierId: selectedTierId,
      pricing: pricingArray,
    });
  };

  if (isServiceLoading || isPricingLoading) return <div className={styles.loader}>Loading...</div>;

  return (
    <div className={styles.container}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className={styles.title}>Service Pricing ({serviceData.name || "Loading..."})</h2>
      </div>

      {/* Tier / Location Selection */}
      <div
        style={{
          display: "flex",
          gap: "20px",
          marginBottom: "20px",
          background: "#f8fafc",
          padding: "16px",
          borderRadius: "8px",
        }}
      >
        <div style={{ flex: 1 }}>
          <label
            style={{
              display: "block",
              fontSize: "12px",
              color: "#64748b",
              marginBottom: "6px",
              fontWeight: 600,
            }}
          >
            1. SELECT TIER
          </label>
          <select
            style={{
              width: "100%",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
            }}
            value={selectedTierId}
            onChange={(e) => setTierSelection({ serviceId, id: e.target.value })}
          >
            <option value="">Select Tier</option>
            {(serviceData.tiers || []).map((t) => {
              const actualId = resolveTierId(t, allTiersList);
              return (
                <option key={actualId} value={actualId}>
                  {t.name || t.tierName || "Tier"}
                </option>
              );
            })}
          </select>
        </div>
        <div style={{ flex: 1 }}>
          <label
            style={{
              display: "block",
              fontSize: "12px",
              color: "#64748b",
              marginBottom: "6px",
              fontWeight: 600,
            }}
          >
            2. SELECT LOCATION
          </label>
          <select
            style={{
              width: "100%",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
            }}
            value={selectedLocId}
            onChange={(e) => setLocationSelection({ serviceId, id: e.target.value })}
          >
            <option value="">Select Location</option>
            {(serviceData.locations || []).map((loc) => (
              <option key={findId(loc)} value={findId(loc)}>
                {loc.name || loc.cityName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className={styles.infoBox}
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
      >
        <p>Manage Component Pricing for selected Tier & Location.</p>
        <button
          className={styles.addBtn}
          onClick={() => {
            handleComponentSelect("");
            setIsModalOpen(true);
          }}
          disabled={!selectedTierId || !selectedLocId}
        >
          Add / Edit Price
        </button>
      </div>

      {currentComponents.length > 0 ? (
        <table data-admin-table className={styles.table}>
          <thead>
            <tr>
              <th>Component Name</th>
              <th>Price (₹)</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {currentComponents.map((c) => {
              const compObj = allTierComponents.find(
                (ac) => findId(ac.componentId || ac) === c.componentId,
              );
              const compName = compObj?.name || c.name || c.componentId;
              return (
                <tr key={c.componentId}>
                  <td>{compName}</td>
                  <td>{c.price}</td>
                  <td>
                    <button
                      className={styles.editBtn}
                      onClick={() => {
                        handleComponentSelect(c.componentId);
                        setIsModalOpen(true);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className={styles.deleteBtn}
                      onClick={() => handleDeletePricing(c.componentId)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p style={{ textAlign: "center", padding: "20px", color: "#94a3b8" }}>
          No pricing set for this Tier & Location.
        </p>
      )}

      {/* Add Pricing Modal */}
      {isModalOpen && (
        <Modal isOpen={true} onClose={() => setIsModalOpen(false)} title="Set Component Price">
          <div className={styles.modalContent}>
            <label className={styles.fieldLabel}>Component</label>
            <select
              className={styles.select}
              value={selectedCompId}
              onChange={(e) => handleComponentSelect(e.target.value)}
            >
              <option value="">Select component to set price</option>
              {allTierComponents.map((comp) => {
                const cId = findId(comp.componentId || comp);
                return (
                  <option key={cId} value={cId}>
                    {comp.name || cId}
                  </option>
                );
              })}
            </select>
            <label className={styles.fieldLabel} style={{ marginTop: "12px" }}>
              Price (₹)
            </label>
            <input
              type="number"
              className={styles.input}
              value={priceInput}
              onChange={(e) =>
                setPriceInputState({ componentId: selectedCompId, value: e.target.value })
              }
              placeholder="Enter price"
            />
            <div className={styles.actions} style={{ marginTop: "20px" }}>
              <button className={styles.backBtn} onClick={() => setIsModalOpen(false)}>
                Cancel
              </button>
              <button className={styles.saveBtn} onClick={handleUpdatePricing}>
                Save
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ServicePricingResolve;

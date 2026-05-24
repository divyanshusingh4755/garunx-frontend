import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchServiceFullPricing, bulkUpdateServicePricing, fetchServiceComponentsByTier } from "../services/serviceServices";

import { fetchComponents } from "../services/productServices";
import { findId } from "../utils/helpers"; // assuming exported helper
import Modal from "../components/UI/Modal/Modal";
import Table from "../components/UI/Table/Table";
import { toast } from "react-hot-toast";
import styles from "./servicePricingResolve.module.css";

const ServicePricingResolve = () => {
  const query = useLocation().search;
  const params = new URLSearchParams(query);
  const serviceId = params.get("serviceId");
  const tierId = params.get("tierId");
  const locationId = params.get("locationId");

  const queryClient = useQueryClient();

  const { data: fullPricingRes, isLoading, isError } = useQuery({
    queryKey: ["serviceFullPricing", serviceId],
    queryFn: async () => fetchServiceFullPricing(serviceId),
    enabled: !!serviceId,
  });
  // Extract current location pricing
  const currentPricing = fullPricingRes?.data?.pricing?.find(p => p.locationId === locationId) || {};
  const components = currentPricing.components || [];

  // Fetch components for tier to populate dropdown in modal
  const { data: tierComponentsRes } = useQuery({
    queryKey: ["tierComponents", serviceId, tierId],
    queryFn: () => fetchServiceComponentsByTier(serviceId, tierId),
    enabled: !!serviceId && !!tierId,
  });

  const allComponents = tierComponentsRes?.data || [];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCompId, setSelectedCompId] = useState("");
  const [priceInput, setPriceInput] = useState("");


  const addPricingMutation = useMutation({
    mutationFn: (payload) => bulkUpdateServicePricing(payload),
    onSuccess: (data, variables) => {
        toast.success("Pricing updated");
        // Optimistically replace the entire pricing array with the payload we sent
        queryClient.setQueryData(["serviceFullPricing", serviceId], (old) => {
          if (!old) return old;
          const updatedPricing = variables.pricing;
          return { ...old, data: { ...old.data, pricing: updatedPricing } };
        });
        // Close modal and reset selections
        setIsModalOpen(false);
        setSelectedCompId("");
        setPriceInput("");
        queryClient.invalidateQueries({ queryKey: ["serviceFullPricing", serviceId] });
      },
    onError: (err) => toast.error(err.message || "Failed to update pricing"),
  });

  // Prefill price when a component is selected
  React.useEffect(() => {
    if (selectedCompId) {
      const existing = components.find(c => c.componentId === selectedCompId);
      setPriceInput(existing ? String(existing.price) : "");
    } else {
      setPriceInput("");
    }
  }, [selectedCompId, components]);

  const handleUpdatePricing = () => {
  if (!selectedCompId || !priceInput) {
    toast.error("Select component and price");
    return;
  }
  // Update existing component or add new for current location
  const filteredComponents = components.filter(c => c.componentId !== selectedCompId);
  const newComponents = [...filteredComponents, { componentId: selectedCompId, price: Number(priceInput) }];
  // Build full pricing array preserving other locations
  const existingPricing = fullPricingRes?.data?.pricing || [];
  const updatedPricing = existingPricing.map(p =>
    p.locationId === locationId ? { ...p, components: newComponents } : p
  );
  const payload = {
    serviceId,
    tierId,
    pricing: updatedPricing,
  };
  addPricingMutation.mutate(payload);
};
   // Delete component from pricing – preserve other locations
   const handleDeletePricing = (compId) => {
     const filteredComponents = components.filter(c => c.componentId !== compId);
     // Build full pricing array preserving other locations
     const existingPricing = fullPricingRes?.data?.pricing || [];
     const updatedPricing = existingPricing.map(p =>
       p.locationId === locationId ? { ...p, components: filteredComponents } : p
     );
     const payload = {
       serviceId,
       tierId,
       pricing: updatedPricing,
     };
     addPricingMutation.mutate(payload);
   };
  if (isLoading) return <div className={styles.loader}>Loading...</div>;
  if (isError) return <div className={styles.error}>Failed to load pricing.</div>;

  // Extract full response fields
  const service = fullPricingRes?.data?.service || {};
  const tier = fullPricingRes?.data?.tier || {};
  const location = fullPricingRes?.data?.location || {};
  // components are derived from currentPricing above
  const summary = fullPricingRes?.data?.summary || {};

  return (
    <div className={styles.container}>
      <h2 className={styles.title}>Pricing Details</h2>
      {/* Service / Tier / Location Info */}
      <div className={styles.infoBox}>
        <p><strong>Service:</strong> {service.name || "-"}</p>
        <p><strong>Tier:</strong> {tier.name || "-"}</p>
        <p><strong>Location:</strong> {location.name || "-"}</p>
      {/* Add Component button */}
      <button className={styles.addBtn} onClick={() => { setSelectedCompId(""); setIsModalOpen(true); }}>Add Component</button>
      </div>

// Render components table with edit/delete actions
{components.length > 0 ? (
  <table className={styles.table}>
    <thead>
      <tr>
        <th>Component</th>
        <th>Price (₹)</th>
        <th>Actions</th>
      </tr>
    </thead>
    <tbody>
      {components.map(c => {
        const compName = allComponents.find(ac => findId(ac) === c.componentId)?.name || c.componentId;
        return (
          <tr key={c.componentId}>
            <td>{compName}</td>
            <td>{c.price}</td>
            <td>
              <button className={styles.editBtn} onClick={() => { setSelectedCompId(c.componentId); setIsModalOpen(true); }}>Edit</button>
              <button className={styles.deleteBtn} onClick={() => handleDeletePricing(c.componentId)}>Delete</button>
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
) : (
  <p>No pricing set for this tier/location.</p>
)}

// Removed the Add Price button


      {/* Summary */}
      {summary && Object.keys(summary).length > 0 && (
        <div className={styles.summaryBox}>
          <h3>Summary</h3>
          <p><strong>Total Components:</strong> {summary.totalComponents}</p>
          <p><strong>Required Components:</strong> {summary.requiredComponentCount}</p>
          <p><strong>Optional Components:</strong> {summary.optionalComponentCount}</p>
          <p><strong>Starting Price:</strong> {summary.startingPrice}</p>
          <p><strong>Available:</strong> {summary.isAvailable ? "Yes" : "No"}</p>
        </div>
      )}

      {/* Removed the Set Price button */}
      {/* The edit button now opens the modal for both add and edit */}


      {/* Add Pricing Modal */}
      {isModalOpen && (
        <Modal isOpen={true} onClose={() => setIsModalOpen(false)} title="Set Component Price">
          <div className={styles.modalContent}>
            <label className={styles.fieldLabel}>Component (Unpriced)</label>
            <select
              className={styles.select}
              value={selectedCompId}
              onChange={e => setSelectedCompId(e.target.value)}
            >
              <option value="">Select component to set price</option>
              {allComponents
                .filter(comp => !components.find(c => c.componentId === findId(comp)))
                .map(comp => (
                  <option key={findId(comp)} value={findId(comp)}>{comp.name}</option>
              ))}
            </select>
            <label className={styles.fieldLabel}>Price (₹)</label>
            <input
              type="number"
              className={styles.input}
              value={priceInput}
              onChange={e => setPriceInput(e.target.value)}
            />
            <div className={styles.actions}>
              <button className={styles.backBtn} onClick={() => setIsModalOpen(false)}>Cancel</button>
              <button className={styles.saveBtn} onClick={handleUpdatePricing}>Update</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ServicePricingResolve;

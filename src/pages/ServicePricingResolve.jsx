import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchServicePricing, bulkUpdateServicePricing, fetchServiceComponentsByTier } from "../services/serviceServices";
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

  const { data: pricingRes, isLoading, isError } = useQuery({
    queryKey: ["servicePricingResolve", serviceId, tierId, locationId],
    queryFn: async () => {
      if (!serviceId || !tierId || !locationId) return null;
      const res = await fetchServicePricing(serviceId, tierId, locationId);
      return res?.data || res;
    },
    enabled: !!serviceId && !!tierId && !!locationId,
  });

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
    onSuccess: () => {
      toast.success("Pricing added");
      queryClient.invalidateQueries(["servicePricingResolve", serviceId, tierId, locationId]);
      setIsModalOpen(false);
    },
    onError: (err) => toast.error(err.message || "Failed to add pricing"),
  });

  const handleAddPricing = () => {
    if (!selectedCompId || !priceInput) {
      toast.error("Select component and price");
      return;
    }
    const payload = {
      serviceId,
      tierId,
      pricing: [
        {
          locationId,
          components: [
            { componentId: selectedCompId, price: Number(priceInput) }
          ]
        }
      ]
    };
    addPricingMutation.mutate(payload);
  };

  if (isLoading) return <div className={styles.loader}>Loading...</div>;
  if (isError) return <div className={styles.error}>Failed to load pricing.</div>;

  const components = pricingRes?.pricing?.[0]?.components || [];

  return (
    <div className={styles.container}>
      <h2 className={styles.title}>Pricing Details</h2>
      {components.length > 0 ? (
        <Table
          columns={[
            { header: "Component", accessor: "name" },
            { header: "Price (₹)", accessor: "price" }
          ]}
          data={components.map(c => {
            const compName = allComponents.find(ac => findId(ac) === c.componentId)?.name || c.componentId;
            return { name: compName, price: c.price };
          })}
        />
      ) : (
        <p>No pricing set for this tier/location.</p>
      )}
      <button className={styles.addBtn} onClick={() => setIsModalOpen(true)}>
        Add Pricing
      </button>

      {isModalOpen && (
        <Modal isOpen={true} onClose={() => setIsModalOpen(false)} title="Add Pricing">
          <div className={styles.modalContent}>
            <label className={styles.fieldLabel}>Component</label>
            <select
              className={styles.select}
              value={selectedCompId}
              onChange={e => setSelectedCompId(e.target.value)}
            >
              <option value="">Select component</option>
              {allComponents.map(comp => (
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
              <button className={styles.saveBtn} onClick={handleAddPricing}>Save</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ServicePricingResolve;

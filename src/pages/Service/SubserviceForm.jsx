import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layout, FileText, Hash, Check, X, ArrowRight, Package, ChevronRight } from "lucide-react";
import {
  createSubservice,
  updateSubservice,
  addSubserviceProducts,
} from "../../services/serviceServices";
import { fetchComponents } from "../../services/productServices";
import styles from "./serviceForm.module.css";
import { toast } from "react-hot-toast";

const SubserviceForm = ({ serviceId, subservice, onClose }) => {
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState(() =>
    subservice
      ? {
          name: subservice.name || "",
          slug: subservice.slug || "",
          description: subservice.description || "",
          displayOrder: subservice.displayOrder || 0,
          componentIds: subservice.componentIds || subservice.productIds || [],
        }
      : {
          name: "",
          slug: "",
          description: "",
          displayOrder: 0,
          componentIds: [],
        },
  );

  // --- Fetch Components for Selection ---
  const { data: componentsRes = [] } = useQuery({
    queryKey: ["allComponentsForSubservice"],
    queryFn: () => fetchComponents(),
  });

  const allComponents = React.useMemo(() => {
    const res = componentsRes;
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.data)) return res.data.data;
    if (Array.isArray(res?.components)) return res.components;
    if (Array.isArray(res?.data?.components)) return res.data.components;
    return [];
  }, [componentsRes]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      let subId = subservice?._id?.$oid || subservice?._id;
      const isEdit = !!subservice;

      if (isEdit) {
        // Step 1: Update text details
        await updateSubservice(serviceId, subId, data);
        // Step 2: Update component mappings
        const componentsPayload = (data.componentIds || []).map((id) => ({
          variantId: id,
          isRemovable: true,
          isEditable: true,
        }));
        await addSubserviceProducts(serviceId, subId, componentsPayload);
      } else {
        // Step 1: Create new subservice
        const res = await createSubservice(serviceId, {
          name: data.name,
          slug: data.slug,
          description: data.description,
          displayOrder: data.displayOrder,
        });

        // Extract new subId (handle nested response)
        const newSubRes = res.data?.data || res.data || res;
        // The API returns the whole service with subservices, typically the new one is at the end
        if (newSubRes.subServices && Array.isArray(newSubRes.subServices)) {
          const lastSub = newSubRes.subServices[newSubRes.subServices.length - 1];
          subId = lastSub?._id?.$oid || lastSub?._id;
        } else {
          subId = newSubRes?._id?.$oid || newSubRes?._id;
        }

        if (subId && data.componentIds?.length > 0) {
          // Step 2: Map components
          const componentsPayload = (data.componentIds || []).map((id) => ({
            variantId: id,
            isRemovable: true,
            isEditable: true,
          }));
          await addSubserviceProducts(serviceId, subId, componentsPayload);
        }
      }

      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", serviceId] });
      toast.success(
        subservice ? "Sub-service updated successfully" : "Sub-service added successfully",
      );
      onClose();
    },
  });

  const toggleComponent = (componentId) => {
    setFormData((prev) => {
      const currentIds = prev.componentIds || [];
      const newIds = currentIds.includes(componentId)
        ? currentIds.filter((id) => id !== componentId)
        : [...currentIds, componentId];
      return { ...prev, componentIds: newIds };
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "displayOrder" ? parseInt(value) || 0 : value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.slug) {
      toast.error("Name and Slug are required");
      return;
    }
    mutation.mutate(formData);
  };

  return (
    <div className={styles.formContainer} style={{ maxWidth: "600px", padding: "0" }}>
      <form onSubmit={handleSubmit} className={styles.formContent}>
        <div className={styles.formGrid} style={{ gridTemplateColumns: "1fr" }}>
          <div className={styles.inputGroup}>
            <label>
              <Layout size={16} /> SUB-SERVICE NAME *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. CCTV Installation"
              required
            />
          </div>

          <div className={styles.inputGroup}>
            <label>
              <Hash size={16} /> SLUG *
            </label>
            <input
              type="text"
              name="slug"
              value={formData.slug}
              onChange={handleChange}
              placeholder="e.g. cctv-installation"
              required
              disabled={!!subservice}
              style={subservice ? { background: "#f8fafc", cursor: "not-allowed" } : {}}
            />
          </div>

          <div className={styles.inputGroup}>
            <label>
              <FileText size={16} /> DESCRIPTION
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={4}
              placeholder="Describe the sub-service..."
            />
          </div>

          <div className={styles.inputGroup}>
            <label>
              <ArrowRight size={16} /> DISPLAY ORDER
            </label>
            <input
              type="number"
              name="displayOrder"
              value={formData.displayOrder}
              onChange={handleChange}
              placeholder="0, 1, 2..."
            />
          </div>

          <div className={styles.inputGroup} style={{ marginTop: "10px" }}>
            <label style={{ marginBottom: "12px" }}>
              <Package size={16} /> ASSOCIATED COMPONENTS
            </label>
            <div
              className={styles.productSelection}
              style={{
                maxHeight: "300px",
                overflowY: "auto",
                padding: "10px",
                background: "#f8fafc",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                {allComponents.length === 0 && (
                  <div className={styles.noProducts}>
                    No components available to select.
                    <br />
                    <br />
                    <small style={{ color: "red", wordBreak: "break-all" }}>
                      DEBUG: {JSON.stringify(componentsRes)}
                    </small>
                  </div>
                )}
                {allComponents.map((component) => {
                  const cId = component._id?.$oid || component._id;
                  const isSelected = formData.componentIds?.includes(cId);
                  return (
                    <div
                      key={cId}
                      className={`${styles.productItem} ${isSelected ? styles.selectedProduct : ""}`}
                      onClick={() => toggleComponent(cId)}
                      style={{
                        padding: "8px",
                        border: "1px solid #eee",
                        borderRadius: "8px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        background: isSelected ? "#eef2ff" : "#fff",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: "500",
                          flex: 1,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {component.name}
                      </span>
                      {isSelected && <ChevronRight size={14} color="#4318ff" />}
                    </div>
                  );
                })}
              </div>
              {allComponents.length === 0 && (
                <div
                  style={{
                    textAlign: "center",
                    padding: "20px",
                    color: "#a3aed0",
                    fontSize: "13px",
                  }}
                >
                  No components available.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className={styles.formActions} style={{ marginTop: "20px" }}>
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.submitBtn} disabled={mutation.isPending}>
            {mutation.isPending ? (
              subservice ? (
                "Updating..."
              ) : (
                "Adding..."
              )
            ) : (
              <>
                <Check size={18} /> {subservice ? "Update Sub-service" : "Add Sub-service"}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default SubserviceForm;

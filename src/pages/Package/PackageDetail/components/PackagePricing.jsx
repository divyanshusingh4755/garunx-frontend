import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updatePackage } from "../../../../services/packageServices";
import { Pencil, Check, X } from "lucide-react";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";

const PackagePricing = ({ pkg }) => {
  const queryClient = useQueryClient();
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const updateMutation = useMutation({
    mutationFn: (payload) => updatePackage(pkg._id || pkg.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      queryClient.invalidateQueries(["packages"]);
      setEditingField(null);
      toast.success("Pricing updated!");
    }
  });

  const startEditing = (field, value) => {
    setEditingField(field);
    setEditValue(value || "");
  };

  const handleSave = () => {
    const basePricing = pkg.pricing || { type: "FIXED", fixedPrice: 0, discountPercentage: 0 };
    let updatedPricing = { ...basePricing };

    if (editingField === "pricing.type") {
      updatedPricing.type = editValue;
    } else if (editingField === "pricing.fixedPrice") {
      updatedPricing.fixedPrice = parseInt(editValue) || 0;
    } else if (editingField === "pricing.discountPercentage") {
      updatedPricing.discountPercentage = parseInt(editValue) || 0;
    }

    updateMutation.mutate({ pricing: updatedPricing });
  };

  return (
    <div className={styles.detailsGridContainer}>
      <div className={styles.detailColumn}>
         <EditableRow 
            label="Pricing Type" 
            field="pricing.type" 
            value={pkg.pricing?.type || "FIXED"} 
            isEditing={editingField === "pricing.type"}
            editValue={editValue}
            setEditValue={setEditValue}
            onStart={() => startEditing("pricing.type", pkg.pricing?.type)}
            onSave={handleSave}
            onCancel={() => setEditingField(null)}
            type="select"
            options={["FIXED", "DERIVED"]}
         />
         {pkg.pricing?.type === "FIXED" && (
            <EditableRow 
               label="Fixed Price (₹)" 
               field="pricing.fixedPrice" 
               value={pkg.pricing?.fixedPrice} 
               isEditing={editingField === "pricing.fixedPrice"}
               editValue={editValue}
               setEditValue={setEditValue}
               onStart={() => startEditing("pricing.fixedPrice", pkg.pricing?.fixedPrice)}
               onSave={handleSave}
               onCancel={() => setEditingField(null)}
               type="number"
            />
         )}
         <EditableRow 
            label="Discount (%)" 
            field="pricing.discountPercentage" 
            value={pkg.pricing?.discountPercentage || 0} 
            isEditing={editingField === "pricing.discountPercentage"}
            editValue={editValue}
            setEditValue={setEditValue}
            onStart={() => startEditing("pricing.discountPercentage", pkg.pricing?.discountPercentage || 0)}
            onSave={handleSave}
            onCancel={() => setEditingField(null)}
            type="number"
         />
      </div>
    </div>
  );
};

const EditableRow = ({ label, value, isEditing, editValue, setEditValue, onStart, onSave, onCancel, type = "text", options = [], canEdit = true }) => {
  return (
    <div className={styles.detailRow}>
      <label className={styles.fieldLabel}>{label}</label>
      <div className={styles.fieldValueContainer}>
         {isEditing ? (
           <div className={styles.editInputGroup}>
              {type === "select" ? (
                <select 
                   className={styles.inlineSelect}
                   value={editValue}
                   onChange={(e) => setEditValue(e.target.value)}
                   autoFocus
                >
                   {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              ) : (
                <input 
                  type={type}
                  className={styles.inlineInput}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  autoFocus
                />
              )
            }
              <div className={styles.editActions}>
                 <button className={styles.saveBtn} onClick={onSave}><Check size={16} /></button>
                 <button className={styles.cancelBtn} onClick={onCancel}><X size={16} /></button>
              </div>
           </div>
         ) : (
           <div className={styles.displayValueGroup}>
              <span className={styles.fieldDisplayValue}>{value || (value === 0 ? "0" : "Not Set")}</span>
              {canEdit && (
                <button className={styles.inlineEditBtn} onClick={onStart}>
                  <Pencil size={14} />
                </button>
              )}
           </div>
         )}
      </div>
    </div>
  );
};

export default PackagePricing;

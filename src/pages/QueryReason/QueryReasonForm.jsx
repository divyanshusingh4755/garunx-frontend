import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Tag, HelpCircle, Hash } from "lucide-react";
import { createFAQ, updateFAQ } from "../../services/faqServices";
import styles from "../Coupon/coupon.module.css";
import { toast } from "react-hot-toast";

const QueryReasonForm = ({ editData, existingData = [], onClose, onSuccess }) => {
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    name: editData?.name || "",
    question: editData?.question || "",
    faqType: editData?.faqType || "User_Query",
    displayOrder: editData?.displayOrder || "",
    isActive: editData?.isActive !== undefined ? editData.isActive : true,
  });

  const mutation = useMutation({
    mutationFn: (data) => {
      // Inject hardcoded answer
      const payload = { ...data, answer: "garunx query" };
      return editData?._id ? updateFAQ(editData._id, payload) : createFAQ(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["faqs"]);
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    },
  });

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    let parsedValue = value;

    if (type === "number") {
      parsedValue = Number(value);
    } else if (value === "true" || value === "false") {
      parsedValue = value === "true";
    }

    setFormData((prev) => ({ ...prev, [name]: parsedValue }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return toast.error("Name is required");
    if (!formData.question.trim()) return toast.error("Question is required");
    if (!formData.displayOrder) return toast.error("Display order is required");
    
    const orderNum = Number(formData.displayOrder);
    if (isNaN(orderNum) || orderNum < 1) return toast.error("Display order must be a valid number");
    
    const currentFaqType = formData.faqType || "User_Query";
    const isDuplicate = existingData?.some(
      (item) => item.displayOrder === orderNum && (item.faqType || "User_Query") === currentFaqType && item._id !== editData?._id
    );
    if (isDuplicate) return toast.error(`Display order ${orderNum} is already assigned to another ${currentFaqType} query.`);
    
    const payload = {
      ...formData,
      displayOrder: orderNum,
    };
    
    mutation.mutate(payload);
  };

  return (
    <div className={styles.formContainer}>
      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid}>
          {/* Row 1 */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <Tag size={14} /> TYPE *
              </label>
              <select
                name="faqType"
                value={formData.faqType}
                onChange={handleChange}
                required
              >
                <option value="User_Query">User Query</option>
                <option value="Coordinator_Query">Coordinator Query</option>
              </select>
            </div>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <Hash size={14} /> DISPLAY ORDER *
              </label>
              <input
                type="number"
                name="displayOrder"
                value={formData.displayOrder}
                onChange={handleChange}
                min="1"
                required
              />
            </div>
          </div>

          {/* Row 2 */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <Tag size={14} /> NAME *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <HelpCircle size={14} /> QUESTION *
              </label>
              <input
                type="text"
                name="question"
                value={formData.question}
                onChange={handleChange}
                placeholder="E.g. Service was delayed"
                required
              />
            </div>
          </div>
        </div>

        <div className={styles.formActions}>
          <button type="button" className={styles.cancelBtn} onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </button>
          <button type="submit" className={styles.submitBtn} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className={styles.spinner} /> Saving...
              </>
            ) : (
              editData?._id ? "Update" : "Create"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default QueryReasonForm;

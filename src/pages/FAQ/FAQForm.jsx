import { usePermission } from "../../hooks/usePermission";
import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Tag, HelpCircle, FileText, Hash } from "lucide-react";
import { createFAQ, updateFAQ } from "../../services/faqServices";
import styles from "../Coupon/coupon.module.css";
import { toast } from "react-hot-toast";

const FAQForm = ({ editData, existingData = [], onClose, onSuccess }) => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    name: editData?.name || "",
    question: editData?.question || "",
    answer: editData?.answer || "",
    faqType: editData?.faqType || "User",
    displayOrder: editData?.displayOrder || "",
    isActive: editData?.isActive !== undefined ? editData.isActive : true,
  });

  const mutation = useMutation({
    mutationFn: (data) => {
      return editData?._id ? updateFAQ(editData._id, data) : createFAQ(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["faqs"],
      });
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
    if (!(canAccess(editData?._id ? "faq.update" : "faq.create"))) return;
    if (!formData.question.trim()) return toast.error("Question is required");
    if (!formData.answer.trim()) return toast.error("Answer is required");
    if (!formData.displayOrder) return toast.error("Display order is required");

    const orderNum = Number(formData.displayOrder);
    if (isNaN(orderNum) || orderNum < 1) return toast.error("Display order must be a valid number");

    const currentFaqType = formData.faqType || "User";
    const isDuplicate = existingData?.some(
      (item) => item.displayOrder === orderNum && (item.faqType || "User") === currentFaqType && item._id !== editData?._id
    );
    if (isDuplicate) return toast.error(`Display order ${orderNum} is already assigned to another ${currentFaqType} FAQ.`);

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
                <Tag size={14} /> FAQ TYPE *
              </label>
              <select
                name="faqType"
                value={formData.faqType}
                onChange={handleChange}
                required
              >
                <option value="User">User</option>
                <option value="Coordinator">Coordinator</option>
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
                required
              />
            </div>
          </div>

          {/* Row 3 */}
          <div style={{ display: "flex", gap: "15px", flexDirection: "column" }}>
            <div className={styles.field} style={{ width: "100%" }}>
              <label>
                <FileText size={14} /> ANSWER *
              </label>
              <textarea
                name="answer"
                value={formData.answer}
                onChange={handleChange}
                required
                style={{
                  width: "100%",
                  minHeight: "100px",
                  padding: "10px",
                  border: "1px solid #e0e5f2",
                  borderRadius: "8px",
                  fontSize: "14px",
                  color: "#2b3674",
                  outline: "none",
                  resize: "vertical"
                }}
              />
            </div>
          </div>

        </div>

        <div className={styles.formActions}>
          <button type="button" onClick={onClose} className={styles.cancelBtn}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className={styles.submitBtn}
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="gx-spin" /> Saving...
              </>
            ) : editData?._id ? (
              "Update FAQ"
            ) : (
              "Create FAQ"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default FAQForm;

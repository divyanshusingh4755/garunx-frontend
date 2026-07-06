import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Tag, HelpCircle, FileText, Hash } from "lucide-react";
import { createFAQ, updateFAQ } from "../../services/faqServices";
import styles from "../Coupon/coupon.module.css";
import { toast } from "react-hot-toast";

const FAQForm = ({ editData, onClose, onSuccess }) => {
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    name: editData?.name || "",
    question: editData?.question || "",
    answer: editData?.answer || "",
    displayOrder: editData?.displayOrder || 1,
    isActive: editData?.isActive !== undefined ? editData.isActive : true,
  });

  const mutation = useMutation({
    mutationFn: (data) => {
      return editData?._id ? updateFAQ(editData._id, data) : createFAQ(data);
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
    if (!formData.name.trim()) return toast.error("FAQ category/name is required");
    if (!formData.question.trim()) return toast.error("Question is required");
    if (!formData.answer.trim()) return toast.error("Answer is required");
    
    mutation.mutate(formData);
  };

  return (
    <div className={styles.formContainer}>
      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid}>
          {/* Row 1 */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <Tag size={14} /> FAQ NAME (CATEGORY) *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. Order Cancellation"
                required
              />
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
          <div style={{ display: "flex", gap: "15px", flexDirection: "column" }}>
            <div className={styles.field} style={{ width: "100%" }}>
              <label>
                <HelpCircle size={14} /> QUESTION *
              </label>
              <input
                type="text"
                name="question"
                value={formData.question}
                onChange={handleChange}
                placeholder="e.g. Can I cancel my order?"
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
                placeholder="e.g. Yes, you can cancel your order before it is shipped."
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

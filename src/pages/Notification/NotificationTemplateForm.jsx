import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchNotificationTemplateById, createNotificationTemplate, updateNotificationTemplate } from "../../services/notificationServices";
import { Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

const NotificationTemplateForm = ({ templateId, onClose, onSuccess }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    code: "",
    type: "",
    category: "",
    preferenceMode: "OPTIONAL",
    title: "",
    message: "",
    pushTitle: "",
    pushMessage: "",
    isActive: true
  });

  const { data: fetchedData, isLoading: isFetching } = useQuery({
    queryKey: ["notificationTemplate", templateId],
    queryFn: () => fetchNotificationTemplateById(templateId),
    enabled: !!templateId,
  });

  useEffect(() => {
    if (fetchedData) {
      const editData = fetchedData.data || fetchedData.template || fetchedData;
      setFormData({
        code: editData.code || "",
        type: editData.type || "",
        category: editData.category || "",
        preferenceMode: editData.preferenceMode || "OPTIONAL",
        title: editData.title || "",
        message: editData.message || "",
        pushTitle: editData.pushTitle || "",
        pushMessage: editData.pushMessage || "",
        isActive: editData.isActive !== undefined ? editData.isActive : true
      });
    }
  }, [fetchedData]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.code || !formData.type || !formData.title || !formData.message) {
      return toast.error("Please fill required fields (Code, Type, Title, Message)");
    }
    
    setIsSubmitting(true);
    try {
      if (templateId) {
        const { code, ...updatePayload } = formData;
        await updateNotificationTemplate(templateId, updatePayload);
      } else {
        await createNotificationTemplate(formData);
      }
      onSuccess();
      onClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isFetching) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
        <Loader2 className="gx-spin" size={30} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="gx-form">
      <div className="gx-input-grid">
        <div className="gx-input-group">
          <label className="gx-label">TEMPLATE CODE *</label>
          <input
            type="text"
            className="gx-input"
            name="code"
            placeholder="e.g. REVIEW_RECEIVED"
            value={formData.code}
            onChange={handleChange}
            required
            disabled={!!templateId} // usually codes shouldn't change
          />
        </div>
        <div className="gx-input-group">
          <label className="gx-label">TYPE *</label>
          <select
            className="gx-select"
            name="type"
            value={formData.type}
            onChange={handleChange}
            required
            disabled={!!templateId}
          >
            <option value="" disabled>Select Type</option>
            <option value="BOOKING">BOOKING</option>
            <option value="PAYMENT">PAYMENT</option>
            <option value="QUERY">QUERY</option>
            <option value="REVIEW">REVIEW</option>
            <option value="PROMOTIONAL">PROMOTIONAL</option>
            <option value="APP_UPDATE">APP_UPDATE</option>
            <option value="NEW_FEATURE">NEW_FEATURE</option>
            <option value="SYSTEM">SYSTEM</option>
          </select>
        </div>
      </div>

      <div className="gx-input-grid">
        <div className="gx-input-group">
          <label className="gx-label">CATEGORY</label>
          <input
            type="text"
            className="gx-input"
            name="category"
            placeholder="e.g. REVIEW"
            value={formData.category}
            onChange={handleChange}
          />
        </div>
        <div className="gx-input-group">
          <label className="gx-label">PREFERENCE MODE</label>
          <select
            className="gx-select"
            name="preferenceMode"
            value={formData.preferenceMode}
            onChange={handleChange}
          >
            <option value="OPTIONAL">OPTIONAL</option>
            <option value="MANDATORY">MANDATORY</option>
          </select>
        </div>
      </div>

      <div className="gx-input-group">
        <label className="gx-label">IN-APP TITLE *</label>
        <input
          type="text"
          className="gx-input"
          name="title"
          placeholder="New review received"
          value={formData.title}
          onChange={handleChange}
          required
        />
      </div>

      <div className="gx-input-group">
        <label className="gx-label">IN-APP MESSAGE *</label>
        <textarea
          className="gx-textarea"
          name="message"
          placeholder="You received a {{rating}}-star review..."
          value={formData.message}
          onChange={handleChange}
          required
          rows={3}
        />
      </div>
      
      <div className="gx-input-group">
        <label className="gx-label">PUSH NOTIFICATION TITLE</label>
        <input
          type="text"
          className="gx-input"
          name="pushTitle"
          placeholder="Push notification title"
          value={formData.pushTitle}
          onChange={handleChange}
        />
      </div>

      <div className="gx-input-group">
        <label className="gx-label">PUSH NOTIFICATION MESSAGE</label>
        <textarea
          className="gx-textarea"
          name="pushMessage"
          placeholder="Push notification body text..."
          value={formData.pushMessage}
          onChange={handleChange}
          rows={3}
        />
      </div>

      <div className="gx-form-actions">
        <button type="button" onClick={onClose} className="gx-btn-neutral">
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting} className="gx-btn-primary">
          {isSubmitting ? <Loader2 className="gx-spin" size={16} /> : (templateId ? "Update Template" : "Save Template")}
        </button>
      </div>
    </form>
  );
};

export default NotificationTemplateForm;

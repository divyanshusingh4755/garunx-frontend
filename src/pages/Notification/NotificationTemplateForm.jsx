import { usePermission } from "../../hooks/usePermission";
import styles from "./notificationTemplate.module.css";
import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchNotificationTemplateById,
  createNotificationTemplate,
  updateNotificationTemplate,
} from "../../services/notificationServices";
import { Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

const NotificationTemplateForm = ({ templateId, onClose, onSuccess }) => {
  const { canAccess } = usePermission();
  const canManage = canAccess("notifications.manage_templates");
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
    isActive: true,
  });

  const {
    data: fetchedData,
    isLoading: isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["notificationTemplate", templateId],
    queryFn: () => fetchNotificationTemplateById(templateId),
    enabled: canManage && !!templateId,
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
        isActive: editData.isActive !== undefined ? editData.isActive : true,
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
    if (!canManage) return toast.error("Access denied");
    if (!formData.code || !formData.type || !formData.title || !formData.message) {
      return toast.error("Please fill required fields (Code, Type, Title, Message)");
    }

    setIsSubmitting(true);
    try {
      if (templateId) {
        const { code: _code, ...updatePayload } = formData;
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
      <div style={{ display: "flex", justifyContent: "center", padding: "40px" }}>
        <Loader2 className="gx-spin" size={30} />
      </div>
    );
  }

  if (isError)
    return (
      <div className={styles.error} role="alert">
        Unable to load template.{" "}
        <button type="button" className="gx-btn-neutral" onClick={() => refetch()}>
          Retry
        </button>
      </div>
    );

  return (
    <form onSubmit={handleSubmit} className={`gx-form ${styles.form}`}>
      <div className="gx-input-grid">
        <div className="gx-input-group">
          <label className="gx-label" htmlFor="notification-code">
            Template Code *
          </label>
          <input
            type="text"
            className="gx-input"
            name="code"
            id="notification-code"
            placeholder="e.g. REVIEW_RECEIVED"
            value={formData.code}
            onChange={handleChange}
            required
            disabled={!!templateId} // usually codes shouldn't change
          />
        </div>
        <div className="gx-input-group">
          <label className="gx-label" htmlFor="notification-type">
            Type *
          </label>
          <select
            className="gx-select"
            name="type"
            id="notification-type"
            value={formData.type}
            onChange={handleChange}
            required
            disabled={!!templateId}
          >
            <option value="" disabled>
              Select Type
            </option>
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
          <label className="gx-label" htmlFor="notification-category">
            Category
          </label>
          <input
            type="text"
            className="gx-input"
            name="category"
            id="notification-category"
            placeholder="e.g. REVIEW"
            value={formData.category}
            onChange={handleChange}
          />
        </div>
        <div className="gx-input-group">
          <label className="gx-label" htmlFor="notification-preferenceMode">
            Preference Mode
          </label>
          <select
            className="gx-select"
            name="preferenceMode"
            id="notification-preferenceMode"
            value={formData.preferenceMode}
            onChange={handleChange}
          >
            <option value="OPTIONAL">OPTIONAL</option>
            <option value="MANDATORY">MANDATORY</option>
          </select>
        </div>
      </div>

      <h3 className={styles.section}>In-app notification</h3>
      <div className="gx-input-group">
        <label className="gx-label" htmlFor="notification-title">
          In-app Title *
        </label>
        <input
          type="text"
          className="gx-input"
          name="title"
          id="notification-title"
          placeholder="New review received"
          value={formData.title}
          onChange={handleChange}
          required
        />
      </div>

      <div className="gx-input-group">
        <label className="gx-label" htmlFor="notification-message">
          In-app Message *
        </label>
        <textarea
          className="gx-textarea"
          name="message"
          id="notification-message"
          placeholder="You received a {{rating}}-star review..."
          value={formData.message}
          onChange={handleChange}
          required
          rows={3}
        />
      </div>

      <h3 className={styles.section}>Push notification</h3>
      <div className="gx-input-group">
        <label className="gx-label" htmlFor="notification-pushTitle">
          Push Notification Title
        </label>
        <input
          type="text"
          className="gx-input"
          name="pushTitle"
          id="notification-pushTitle"
          placeholder="Push notification title"
          value={formData.pushTitle}
          onChange={handleChange}
        />
      </div>

      <div className="gx-input-group">
        <label className="gx-label" htmlFor="notification-pushMessage">
          Push Notification Message
        </label>
        <textarea
          className="gx-textarea"
          name="pushMessage"
          id="notification-pushMessage"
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
        <button type="submit" disabled={isSubmitting || !canManage} className="gx-btn-primary">
          {isSubmitting ? (
            <Loader2 className="gx-spin" size={16} />
          ) : templateId ? (
            "Update Template"
          ) : (
            "Save Template"
          )}
        </button>
      </div>
    </form>
  );
};

export default NotificationTemplateForm;

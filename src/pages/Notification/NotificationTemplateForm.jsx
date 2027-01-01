import { useAuth } from "../../hooks/useAuth";
import { usePermission } from "../../hooks/usePermission";
import styles from "./notificationTemplate.module.css";
import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchNotificationTemplateById,
  createNotificationTemplate,
  updateNotificationTemplate,
} from "../../services/notificationServices";
import { Loader2 } from "lucide-react";
import {
  NOTIFICATION_TYPES,
  knownTemplate,
  normalizeTemplate,
  preferenceModes,
  templateErrors,
} from "./notificationRules.mjs";

const initial = {
  code: "",
  type: "",
  category: "",
  preferenceMode: "OPTIONAL",
  title: "",
  message: "",
  emailSubject: "",
  emailBody: "",
  pushTitle: "",
  pushMessage: "",
  isActive: true,
};

export default function NotificationTemplateForm({ templateId, onClose, onSuccess, onBusyChange }) {
  const { canAccess } = usePermission();
  const { sessionKey } = useAuth();
  const canManage = canAccess("notifications.manage_templates");
  const client = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const locked = useRef(false);
  const loadedId = useRef(null);
  const [formData, setFormData] = useState(initial);
  const [errors, setErrors] = useState([]);
  const query = useQuery({
    queryKey: ["notificationTemplate", templateId, sessionKey],
    queryFn: () => fetchNotificationTemplateById(templateId),
    enabled: canManage && !!templateId,
    refetchOnWindowFocus: false,
    staleTime: 0,
  });
  useEffect(() => {
    if (templateId && query.isSuccess && !query.isFetching && loadedId.current !== templateId) {
      const editData = query.data.data;
      if (!editData) return;
      loadedId.current = templateId;
      setFormData({
        ...initial,
        ...normalizeTemplate(editData),
        isActive: editData.isActive !== false,
      });
    }
  }, [query.isSuccess, query.isFetching, query.data, templateId]);

  const expected = knownTemplate(formData.code);
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setErrors([]);
    setFormData((prev) => {
      const next = { ...prev, [name]: type === "checkbox" ? checked : value };
      if (name === "type" && ["PROMOTIONAL", "APP_UPDATE", "NEW_FEATURE"].includes(value))
        next.category = value;
      if (name === "category" || name === "type") {
        if (!next.category && name === "type") next.category = value;
        const modes = preferenceModes(next.category);
        if (!modes.includes(next.preferenceMode)) next.preferenceMode = modes[0];
      }
      return next;
    });
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canManage || locked.current || (templateId && loadedId.current !== templateId)) return;
    const validation = templateErrors(formData);
    if (validation.length) {
      setErrors(validation);
      return;
    }
    if (
      expected &&
      !formData.isActive &&
      !window.confirm(
        "Deactivate this event template? Automatic notifications using it may stop until it is reactivated.",
      )
    )
      return;
    locked.current = true;
    setIsSubmitting(true);
    onBusyChange?.(true);
    try {
      const payload = normalizeTemplate(formData);
      if (templateId) {
        const { code: _code, ...updatePayload } = payload;
        await updateNotificationTemplate(templateId, updatePayload);
        client.invalidateQueries({ queryKey: ["notificationTemplate", templateId, sessionKey] });
      } else await createNotificationTemplate(payload);
      onSuccess();
      onClose();
    } catch (error) {
      setErrors([error.response?.data?.message || error.message || "Unable to save template."]);
    } finally {
      locked.current = false;
      setIsSubmitting(false);
      onBusyChange?.(false);
    }
  };

  if (!canManage) return <p role="alert">You do not have permission to manage templates.</p>;
  if (templateId && query.isError && loadedId.current !== templateId)
    return (
      <div className={styles.error} role="alert">
        Unable to load template.{" "}
        <button type="button" className="gx-btn-neutral" onClick={() => query.refetch()}>
          Retry
        </button>
      </div>
    );
  if (templateId && loadedId.current !== templateId)
    return (
      <div role="status" className={styles.error}>
        <Loader2 className="gx-spin" size={24} /> Loading template…
      </div>
    );

  const field = (name, label, multiline = false, maxLength, required = false) => {
    const Tag = multiline ? "textarea" : "input";
    return (
      <div className="gx-input-group">
        <label className="gx-label" htmlFor={`notification-${name}`}>
          {label}
          {required ? " *" : ""}
        </label>
        <Tag
          className={multiline ? "gx-textarea" : "gx-input"}
          name={name}
          id={`notification-${name}`}
          value={formData[name]}
          onChange={handleChange}
          maxLength={maxLength}
          required={required}
          {...(multiline ? { rows: name === "emailBody" ? 5 : 3 } : { type: "text" })}
        />
      </div>
    );
  };
  return (
    <form onSubmit={handleSubmit} className={`gx-form ${styles.form}`}>
      <fieldset className={styles.fieldset} disabled={isSubmitting}>
        <div className="gx-input-grid">
          <div className="gx-input-group">
            <label className="gx-label" htmlFor="notification-code">
              Template code *
            </label>
            <input
              className="gx-input"
              name="code"
              id="notification-code"
              required
              maxLength={100}
              placeholder="REVIEW_RECEIVED"
              value={formData.code}
              onChange={handleChange}
              disabled={!!templateId}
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
              required
              value={formData.type}
              onChange={handleChange}
            >
              <option value="">Select type</option>
              {NOTIFICATION_TYPES.map((t) => (
                <option value={t} key={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="gx-input-grid">
          <div className="gx-input-group">
            <label className="gx-label" htmlFor="notification-category">
              Category *
            </label>
            <select
              className="gx-select"
              name="category"
              id="notification-category"
              required
              value={formData.category}
              onChange={handleChange}
            >
              <option value="">Select category</option>
              {NOTIFICATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="gx-input-group">
            <label className="gx-label" htmlFor="notification-preferenceMode">
              Preference mode *
            </label>
            <select
              className="gx-select"
              name="preferenceMode"
              id="notification-preferenceMode"
              value={formData.preferenceMode}
              onChange={handleChange}
              required
            >
              {!preferenceModes(formData.category).includes(formData.preferenceMode) && (
                <option value={formData.preferenceMode} disabled>
                  Invalid: {formData.preferenceMode || "not set"}
                </option>
              )}
              {preferenceModes(formData.category).map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </div>
        </div>
        {expected && (
          <div className={styles.policyHint}>
            <strong>Backend event template</strong>
            <p>
              Expected policy: {expected.type} / {expected.category} / {expected.preferenceMode}
            </p>
            <p>
              Available placeholders:{" "}
              {expected.variables.length
                ? expected.variables.map((v) => "{{" + v + "}}").join(", ")
                : "None"}
            </p>
            <p>Required fields: {expected.requiredFields.join(", ")}</p>
            {["type", "category", "preferenceMode"].some(
              (key) => expected[key] !== formData[key],
            ) && (
              <button
                className="gx-btn-neutral"
                type="button"
                onClick={() => {
                  setFormData((p) => ({
                    ...p,
                    type: expected.type,
                    category: expected.category,
                    preferenceMode: expected.preferenceMode,
                  }));
                  setErrors([]);
                }}
              >
                Restore expected policy
              </button>
            )}
          </div>
        )}
        <small>
          Required notifications follow the backend's transactional policy; optional notifications
          respect category preferences.
        </small>
        <label className={styles.activeToggle}>
          <input
            type="checkbox"
            name="isActive"
            checked={formData.isActive}
            onChange={handleChange}
          />{" "}
          Template active
        </label>
        <h3 className={styles.section}>In-app notification</h3>
        {field("title", "In-app title", false, 200, true)}
        {field("message", "In-app message", true, 2000, true)}
        <h3 className={styles.section}>Push notification</h3>
        {field("pushTitle", "Push title", false, 200)}
        {field("pushMessage", "Push message", true, 2000)}
        <h3 className={styles.section}>Email template content</h3>
        {field("emailSubject", "Email subject", false, 200)}
        {field("emailBody", "Email body", true)}
        <small>
          Use event placeholders exactly as listed. Email content is edited here; this form does not
          send or monitor emails.
        </small>
      </fieldset>
      {errors.length > 0 && (
        <div role="alert" className={styles.formError}>
          <ul>
            {errors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="gx-form-actions">
        <button type="button" onClick={onClose} className="gx-btn-neutral" disabled={isSubmitting}>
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
}

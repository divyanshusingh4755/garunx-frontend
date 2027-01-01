import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { usePermission } from "../../hooks/usePermission";
import { sendPushNotification } from "../../services/notificationServices";
import { ANNOUNCEMENT_TYPES, AUDIENCES, broadcastError } from "./notificationRules.mjs";
import styles from "./notificationTemplate.module.css";

export default function NotificationBroadcastForm({ template, onClose, onBusyChange }) {
  const { canAccess } = usePermission();
  const client = useQueryClient();
  const [form, setForm] = useState({
    type: template?.type || "SYSTEM", audience: "",
    title: template?.pushTitle || template?.title || "",
    message: template?.pushMessage || template?.message || "",
  });
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const change = e => { setForm(prev => ({ ...prev, [e.target.name]: e.target.value })); setError(""); };
  const submit = async e => {
    e.preventDefault();
    if (locked.current || result || !canAccess("notifications.send")) return;
    const invalid = broadcastError(form);
    if (invalid) return setError(invalid);
    if (!window.confirm(`Send this announcement to ${AUDIENCES[form.audience].toLowerCase()}? This action cannot be undone.`)) return;
    locked.current = true; setBusy(true); onBusyChange?.(true);
    try {
      const response = await sendPushNotification({ ...form, title: form.title.trim(), message: form.message.trim() });
      setResult(response.data);
      await client.invalidateQueries({ queryKey: ["personal-notifications"] });
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Unable to submit announcement.");
      // Network failure can occur after the server has accepted a broadcast.
      if (!err.response) toast.error("Check whether the broadcast was accepted before submitting again.");
    } finally { locked.current = false; setBusy(false); onBusyChange?.(false); }
  };
  if (result) return <div className={styles.form}>
    <h3>Broadcast accepted</h3>
    <p>{result.totalRecipients} eligible recipient(s). {result.pushQueued} push job(s) queued.</p>
    <p>The result reports accepted notifications and queued jobs, not device delivery. Recipients' channel preferences apply.</p>
    <button className="gx-btn-primary" type="button" onClick={onClose}>Done</button>
  </div>;
  return <form className={`gx-form ${styles.form}`} onSubmit={submit}>
    <p>Send a general announcement. Booking, security and other event notifications are generated automatically by the backend.</p>
    <fieldset disabled={busy} className={styles.fieldset}>
      <div className="gx-input-group">
        <label className="gx-label" htmlFor="broadcast-audience">Recipients *</label>
        <select className="gx-select" required id="broadcast-audience" name="audience" value={form.audience} onChange={change}>
          <option value="">Select recipients</option>
          {Object.entries(AUDIENCES).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <div className="gx-input-group">
        <label className="gx-label" htmlFor="broadcast-type">Notification type *</label>
        <select className="gx-select" id="broadcast-type" name="type" value={form.type} onChange={change}>
          {ANNOUNCEMENT_TYPES.map(t => <option key={t} value={t}>{t.replaceAll("_", " ")}</option>)}
        </select>
        <small>{form.type === "SYSTEM" ? "System announcements bypass category preferences; channel preferences still apply." : "This category respects recipients' notification preferences."}</small>
      </div>
      <div className="gx-input-group">
        <label className="gx-label" htmlFor="broadcast-title">Title *</label>
        <input className="gx-input" id="broadcast-title" name="title" value={form.title} onChange={change} required maxLength={200} />
      </div>
      <div className="gx-input-group">
        <label className="gx-label" htmlFor="broadcast-message">Message *</label>
        <textarea className="gx-textarea" id="broadcast-message" name="message" rows={4} value={form.message} onChange={change} required maxLength={2000} />
      </div>
    </fieldset>
    <small>In-app notifications and device push are handled according to backend preferences. This action does not send email.</small>
    {error && <p role="alert" className={styles.formError}>{error}</p>}
    <div className="gx-form-actions">
      <button className="gx-btn-neutral" type="button" disabled={busy} onClick={onClose}>Cancel</button>
      <button className="gx-btn-primary" type="submit" disabled={busy || !canAccess("notifications.send")}>{busy ? "Submitting…" : "Send notification"}</button>
    </div>
  </form>;
}

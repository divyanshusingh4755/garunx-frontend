import React, { useRef, useState } from "react";
import { usePermission } from "../../hooks/usePermission";
import { createPolicy, updatePolicy } from "../../services/policyServices";
import { editable, isConflict } from "./policyLifecycle.mjs";
import RichTextEditor from "../../components/UI/RichTextEditor";
import { safePolicyEditorHtml } from "./policyEditorHtml";
import styles from "./policy.module.css";

export default function PolicyForm({ editData, defaults, onClose, onSuccess, onConflict }) {
  const { canAccess } = usePermission();
  const [form, setForm] = useState(() => ({
    type: editData?.type || defaults?.type || "TERMS",
    userType: editData?.userType || defaults?.userType || "User",
    title: editData?.title || "",
    content: safePolicyEditorHtml(editData?.content || ""),
  }));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [stale, setStale] = useState(false);
  const lock = useRef(false);
  const allowed = editData
    ? canAccess("policy.update") && editable(editData)
    : canAccess("policy.create");
  const change = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function submit(e) {
    e.preventDefault();
    if (lock.current || stale || !allowed || !form.title.trim() || !form.content.trim()) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const content = safePolicyEditorHtml(form.content);
      if (!content.trim()) throw new Error("Enter policy content before saving.");
      const result = editData
        ? await updatePolicy(editData, { title: form.title, content })
        : await createPolicy({ ...form, content });
      if (result?.success !== true)
        throw new Error("The server did not confirm the save. Refresh before retrying.");
      await onSuccess(result.data);
    } catch (e) {
      if (isConflict(e)) {
        setStale(true);
        onConflict?.();
        setError(
          "The version changed. Your unsaved text is retained; copy it if needed, cancel and reopen the latest version.",
        );
      } else {
        setError(e.response?.data?.message || e.message || "Unable to save.");
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className={styles.formGrid} onSubmit={submit}>
      <fieldset disabled={busy || !allowed} className={styles.fieldset}>
        <div className={styles.filters}>
          <label className={styles.field}>
            Policy type
            <select
              aria-label="Policy type"
              disabled={!!editData}
              value={form.type}
              onChange={(e) => change("type", e.target.value)}
            >
              <option value="TERMS">Terms &amp; Conditions</option>
              <option value="PRIVACY">Privacy Policy</option>
              <option value="REFUND">Refund Policy</option>
            </select>
          </label>
          <label className={styles.field}>
            Audience
            <select
              aria-label="Audience"
              disabled={!!editData}
              value={form.userType}
              onChange={(e) => change("userType", e.target.value)}
            >
              <option>User</option>
              <option>Coordinator</option>
            </select>
          </label>
        </div>
        <label className={styles.field}>
          Title
          <input
            aria-label="Title"
            required
            value={form.title}
            onChange={(e) => change("title", e.target.value)}
          />
        </label>
        <div className={styles.field} inert={busy || !allowed ? true : undefined}>
          <label>Policy content</label>
          <RichTextEditor value={form.content} onChange={(v) => change("content", v)} />
          <small>
            Formatting is limited to the safe content supported by the public policy page.
          </small>
        </div>
      </fieldset>
      {editData?.lifecycleStatus === "REVIEWED" && (
        <p className={styles.notice}>
          Saving changes removes the existing review. The version must be reviewed again.
        </p>
      )}
      {error && (
        <p role="alert" className={styles.problem}>
          {error}
        </p>
      )}
      <div className={styles.formActions}>
        <button type="button" className={styles.cancelBtn} disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button className={styles.submitBtn} disabled={busy || stale || !allowed}>
          {busy ? "Saving…" : "Save draft"}
        </button>
      </div>
    </form>
  );
}

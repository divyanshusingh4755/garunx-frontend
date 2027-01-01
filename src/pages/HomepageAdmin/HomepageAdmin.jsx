import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  ClipboardList,
  ExternalLink,
  Eye,
  FileText,
  Flower2,
  Image,
  Inbox,
  Info,
  LayoutTemplate,
  ListOrdered,
  LoaderCircle,
  MapPin,
  Menu,
  MessageSquareQuote,
  Network,
  Package,
  PanelBottom,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Smartphone,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
const Icons = {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  ClipboardList,
  ExternalLink,
  Eye,
  FileText,
  Flower2,
  Image,
  Inbox,
  Info,
  LayoutTemplate,
  ListOrdered,
  LoaderCircle,
  MapPin,
  Menu,
  MessageSquareQuote,
  Network,
  Package,
  PanelBottom,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Smartphone,
  Star,
  Trash2,
  Upload,
  X,
};
import axios from "../../api/axiosInstance";
import { usePermission } from "../../hooks/usePermission";
import {
  SECTIONS,
  DESTINATIONS,
  defaults,
  getAt,
  setAt,
  same,
  clone,
  blankItem,
  itemLabel,
} from "./homepageEditorConfig";
import logo from "../../assets/images/gx-logo.png";
import heroImage from "../Homepage/assets/hero-phone.png";
import aboutImage from "../Homepage/assets/about-ritual.png";
import downloadImage from "../Homepage/assets/download-phone.png";
import serviceImage from "../Homepage/assets/pandit-ji.png";
import packageImage from "../Homepage/assets/asthi-visarjan-package.png";
import mapImage from "../Homepage/assets/sacred-cities-map.png";
import treeImage from "../Homepage/assets/family-tree.png";
import faqImage from "../Homepage/assets/faq-phone.png";
import styles from "./homepageAdmin.module.css";

const errorText = (error) => {
  const status = error?.response?.status;
  if (status === 404)
    return "This endpoint is not available on the connected backend (404). Check the backend version and API base URL.";
  if (status === 403) return "Your account does not have permission for this request.";
  if (status === 409)
    return "Someone changed this content. Reload the latest version before making your changes again.";
  return error?.response?.data?.message || error?.message || "Request failed. Please try again.";
};
const api = {
  content: async () => {
    const { data } = await axios.get("/homepage/admin", { timeout: 15000 });
    if (!data?.success || !data.data || !Number.isSafeInteger(data.meta?.revision))
      throw new Error("The backend did not return editable homepage content and a revision.");
    return { content: data.data, meta: data.meta };
  },
  saveSection: async (key, payload) =>
    (await axios.put("/homepage/admin/sections/" + key, payload, { timeout: 30000 })).data,
  selection: async (name) => {
    const { data } = await axios.get("/homepage/admin/" + name, { timeout: 15000 });
    if (!data?.success || !data.data)
      throw new Error("The backend did not return homepage selections.");
    return data.data;
  },
  saveSelection: async (name, payload) =>
    (await axios.put("/homepage/admin/" + name, payload, { timeout: 30000 })).data,
  enquiries: async (params) =>
    (await axios.get("/homepage/enquiries", { params, timeout: 15000 })).data,
  enquiry: async (id) =>
    (await axios.get("/homepage/enquiries/" + id, { timeout: 15000 })).data.data,
  updateEnquiry: async (id, data) =>
    (await axios.patch("/homepage/enquiries/" + id + "/status", data, { timeout: 30000 })).data,
};
const PUBLIC_KEYS = [
  "public-homepage",
  "public-homepage-featured",
  "public-homepage-cities",
  "public-homepage-social",
];
function refreshPublic(qc) {
  PUBLIC_KEYS.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
}
const queryDefaults = { retry: false, refetchOnWindowFocus: false };
const Icon = ({ name, size = 18, ...props }) => {
  const Comp = Icons[name] || Icons.FileText;
  return <Comp size={size} strokeWidth={1.8} aria-hidden="true" {...props} />;
};
function Button({ children, icon, variant = "secondary", className = "", ...props }) {
  return (
    <button
      type="button"
      className={styles.btn + " " + styles[variant] + " " + className}
      {...props}
    >
      {icon && <Icon name={icon} size={16} />} {children}
    </button>
  );
}
function Notice({ children, action, tone = "warning" }) {
  return (
    <div
      className={styles.notice + " " + styles[tone]}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon
        name={tone === "error" ? "AlertCircle" : tone === "success" ? "CheckCircle2" : "Info"}
      />
      <div>{children}</div>
      {action}
    </div>
  );
}
function Spinner({ children = "Loading…" }) {
  return (
    <div className={styles.loading} role="status">
      <Icon name="LoaderCircle" className={styles.spin} />
      {children}
    </div>
  );
}
function Empty({ title, description }) {
  return (
    <div className={styles.empty}>
      <Icon name="Inbox" size={27} />
      <strong>{title}</strong>
      {description && <p>{description}</p>}
    </div>
  );
}
const fmtDate = (value) =>
  value && !Number.isNaN(new Date(value).valueOf())
    ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "—";
function useGuard(guardRef, dirty, busy) {
  useEffect(() => {
    guardRef.current = { dirty, busy };
    return () => {
      guardRef.current = { dirty: false, busy: false };
    };
  }, [guardRef, dirty, busy]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const fn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", fn);
    return () => window.removeEventListener("beforeunload", fn);
  }, [dirty, busy]);
}
function Asset({ src, fallback, alt = "", className = "" }) {
  const [failed, setFailed] = useState(null);
  const effective = src && failed !== src ? src : fallback;
  return effective ? (
    <img
      className={className}
      src={effective}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(effective)}
    />
  ) : (
    <div className={styles.noImage}>
      <Icon name="Image" size={26} />
    </div>
  );
}
const sampleAssets = {
  header: logo,
  hero: heroImage,
  about: aboutImage,
  download: downloadImage,
  services: serviceImage,
  featured: packageImage,
  locations: mapImage,
  familyTree: treeImage,
  faq: faqImage,
  footer: logo,
};

function ImageField({ value, onChange, disabled, label, fallback, setUploading }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef(null);
  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setError("Choose a JPEG, PNG or WebP image no larger than 5 MB.");
      return;
    }
    setBusy(true);
    setUploading((n) => n + 1);
    setError("");
    try {
      const form = new FormData();
      form.append("image", file);
      const { data } = await axios.post("/homepage/admin/media", form, { timeout: 45000 });
      if (!data?.success || typeof data.url !== "string" || !/^https:\/\//i.test(data.url))
        throw new Error("The upload did not return a valid image URL.");
      onChange(data.url);
      toast.success("Image uploaded. Publish the section to use it.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      setUploading((n) => Math.max(0, n - 1));
    }
  };
  return (
    <div className={styles.imageField}>
      <div className={styles.fieldLabel}>{label}</div>
      <div className={styles.imageRow}>
        <div className={styles.imageThumb}>
          <Asset src={value} fallback={fallback} alt={label} />
        </div>
        <div className={styles.imageControls}>
          <strong>
            {value ? "Custom image" : fallback ? "Default artwork" : "No image selected"}
          </strong>
          <span>JPEG, PNG or WebP · up to 5 MB</span>
          <div className={styles.inline}>
            <Button icon="Upload" disabled={disabled || busy} onClick={() => ref.current?.click()}>
              {busy ? "Uploading…" : value ? "Replace image" : "Upload image"}
            </Button>
            {value && (
              <Button variant="ghost" disabled={disabled || busy} onClick={() => onChange("")}>
                Use default
              </Button>
            )}
          </div>
          <input
            type="file"
            aria-label={"Upload " + label}
            accept="image/jpeg,image/png,image/webp"
            ref={ref}
            hidden
            disabled={disabled || busy}
            onChange={upload}
          />
        </div>
      </div>
      <details className={styles.advanced}>
        <summary>Use an image URL instead</summary>
        <label className={styles.field}>
          <span>Image URL</span>
          <input
            type="text"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled || busy}
            placeholder="https://…"
          />
        </label>
      </details>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
function LinkField({ value, onChange, disabled, label, hint }) {
  const id = React.useId();
  const [custom, setCustom] = useState(false);
  const known = DESTINATIONS.some(([url]) => url === value);
  const customMode = custom || (!!value && !known);
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.fieldLabel}>
        {label}
      </label>
      <select
        id={id}
        value={customMode ? "__custom" : value || ""}
        disabled={disabled}
        onChange={(e) => {
          if (e.target.value === "__custom") {
            setCustom(true);
            return;
          }
          setCustom(false);
          onChange(e.target.value);
        }}
      >
        <option value="">No destination</option>
        {DESTINATIONS.map(([url, name]) => (
          <option key={url} value={url}>
            {name}
          </option>
        ))}
        <option value="__custom">Custom link / app store URL</option>
      </select>
      {customMode && (
        <input
          aria-label={label + " (custom URL)"}
          type="text"
          value={value || ""}
          disabled={disabled}
          maxLength={4000}
          placeholder="https://… or /page"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {hint && <small>{hint}</small>}
    </div>
  );
}
function Field({ spec, value, onChange, disabled, fallback, setUploading }) {
  const { type, label, hint, options } = spec;
  const fieldId = React.useId();
  if (type === "image")
    return <ImageField {...{ value, onChange, disabled, label, fallback, setUploading }} />;
  if (type === "link") return <LinkField {...{ value, onChange, disabled, label, hint }} />;
  return (
    <label
      htmlFor={fieldId}
      className={
        styles.field +
        " " +
        (["textarea", "lines"].includes(type)
          ? styles.wide
          : type === "multiline"
            ? styles.shortField
            : "")
      }
    >
      <span>{label}</span>
      {type === "textarea" || type === "multiline" || type === "lines" ? (
        <textarea
          id={fieldId}
          aria-label={label}
          aria-describedby={hint || type === "link" ? fieldId + "-hint" : undefined}
          rows={type === "multiline" ? 2 : 3}
          disabled={disabled}
          value={type === "lines" ? (value || []).join("\n") : (value ?? "")}
          maxLength={type === "lines" ? undefined : 4000}
          onChange={(e) => onChange(type === "lines" ? e.target.value.split("\n") : e.target.value)}
        />
      ) : type === "select" || type === "rating" ? (
        <select
          id={fieldId}
          aria-label={label}
          aria-describedby={hint || type === "link" ? fieldId + "-hint" : undefined}
          disabled={disabled}
          value={value ?? ""}
          onChange={(e) => onChange(type === "rating" ? Number(e.target.value) : e.target.value)}
        >
          {type === "rating" ? (
            [0, 1, 2, 3, 4, 5].map((n) => (
              <option value={n} key={n}>
                {n === 0 ? "No rating" : n + " star" + (n === 1 ? "" : "s")}
              </option>
            ))
          ) : (
            <>
              {!options.some(([v]) => v === value) && (
                <option value={value ?? ""}>{value || "Choose icon"}</option>
              )}
              {options.map(([v, l]) => (
                <option value={v} key={v}>
                  {l}
                </option>
              ))}
            </>
          )}
        </select>
      ) : (
        <input
          id={fieldId}
          aria-label={label}
          aria-describedby={hint || type === "link" ? fieldId + "-hint" : undefined}
          type="text"
          list={type === "link" ? "homepage-destinations" : undefined}
          disabled={disabled}
          value={value ?? ""}
          maxLength={4000}
          placeholder={type === "link" ? "Choose a section or enter a URL" : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {(hint || type === "link") && (
        <small id={fieldId + "-hint"}>
          {hint || "Choose a homepage section, enter a website path or paste an HTTPS link."}
        </small>
      )}
    </label>
  );
}
function Fields({ fields, value, onChange, disabled, fallback, setUploading }) {
  return (
    <div className={styles.formGrid}>
      {fields.map((spec) => (
        <Field
          key={spec.path}
          spec={spec}
          value={getAt(value, spec.path)}
          onChange={(next) => onChange(setAt(value, spec.path, next))}
          disabled={disabled}
          fallback={fallback}
          setUploading={setUploading}
        />
      ))}
    </div>
  );
}
function ListEditor({ config, section, value, onChange, disabled, setUploading }) {
  const [open, setOpen] = useState(null);
  const items = Array.isArray(value) ? value : [];
  const move = (from, to) => {
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
    setOpen(to);
  };
  return (
    <div className={styles.formCard}>
      <div className={styles.cardTitle}>
        <div>
          <h3>{config.title}</h3>
          <p>
            {config.hint ||
              "Edit a card by selecting it. Use the arrows to change the display order."}
          </p>
        </div>
        <span className={styles.count}>{items.length}/40</span>
      </div>
      <div className={styles.cardList}>
        {items.map((item, index) => (
          <div className={styles.editItem} key={index}>
            <div className={styles.itemRow}>
              <button
                type="button"
                className={styles.itemToggle}
                onClick={() => setOpen(open === index ? null : index)}
                aria-expanded={open === index}
              >
                <Icon name={open === index ? "ChevronDown" : "ChevronRight"} size={16} />
                <span className={styles.order}>{index + 1}</span>
                <strong>{itemLabel(item, config.singular)}</strong>
              </button>
              <div className={styles.itemActions}>
                <button
                  type="button"
                  title="Move up"
                  aria-label={"Move " + itemLabel(item, config.singular) + " up"}
                  disabled={disabled || index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <Icon name="ArrowUp" size={16} />
                </button>
                <button
                  type="button"
                  title="Move down"
                  aria-label={"Move " + itemLabel(item, config.singular) + " down"}
                  disabled={disabled || index === items.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <Icon name="ArrowDown" size={16} />
                </button>
                <button
                  type="button"
                  title="Remove"
                  aria-label={"Remove " + itemLabel(item, config.singular)}
                  disabled={disabled}
                  className={styles.dangerIcon}
                  onClick={() => {
                    if (
                      !window.confirm(
                        "Remove this " +
                          config.singular +
                          "? It will be removed from the homepage when you publish.",
                      )
                    )
                      return;
                    onChange(items.filter((_, i) => i !== index));
                    setOpen(null);
                  }}
                >
                  <Icon name="Trash2" size={16} />
                </button>
              </div>
            </div>
            {open === index && (
              <div className={styles.itemBody}>
                <Fields
                  fields={config.fields}
                  value={item}
                  onChange={(next) => onChange(items.map((old, i) => (i === index ? next : old)))}
                  disabled={disabled}
                  setUploading={setUploading}
                />
              </div>
            )}
          </div>
        ))}
        {!items.length && (
          <Empty
            title={"No " + config.title.toLowerCase() + " yet"}
            description={"Add a " + config.singular + " to get started."}
          />
        )}
      </div>
      <Button
        icon="Plus"
        disabled={disabled || items.length >= 40}
        onClick={() => {
          onChange([...items, blankItem(section, config.path)]);
          setOpen(items.length);
        }}
      >
        Add {config.singular}
      </Button>
    </div>
  );
}
function MiniPreview({ section, value, mode, dirty, connected }) {
  const s = section.key,
    v = value || {},
    list = Array.isArray(v) ? v : v.items || v.links || [];
  const heading = v.title || v.eyebrow || section.label;
  const isList = [
    "steps",
    "stats",
    "services",
    "featured",
    "locations",
    "testimonials",
    "faq",
  ].includes(s);
  const showImage = [
    "header",
    "hero",
    "about",
    "download",
    "locations",
    "familyTree",
    "faq",
    "footer",
  ].includes(s);
  return (
    <aside className={styles.preview}>
      <div className={styles.previewTop}>
        <Icon name="Eye" size={17} />
        <strong>Content preview</strong>
        <span>{dirty ? "Draft" : connected ? "Saved" : "Sample"}</span>
      </div>
      <div className={styles.previewCanvas}>
        {s === "header" || s === "footer" ? (
          <>
            <Asset className={styles.previewLogo} src={v.logoUrl} fallback={logo} alt="Garunx" />
            <h3>{v.tagline || v.logoAlt}</h3>
            <div className={styles.previewPills}>
              {(v.links || []).map((l, i) => (
                <span key={i}>{l.label}</span>
              ))}
            </div>
            {v.action?.label && <b className={styles.previewBtn}>{v.action.label}</b>}
            {v.copyright && <small>{v.copyright}</small>}
          </>
        ) : (
          <>
            {v.eyebrow && <div className={styles.previewEyebrow}>{v.eyebrow}</div>}
            {s !== "stats" && (
              <h3>
                {heading}
                <em>{v.accent}</em>
                {v.subtitle && <span>{v.subtitle}</span>}
              </h3>
            )}
            {v.description && <p>{v.description}</p>}
            {showImage && (
              <div className={styles.previewImage}>
                <Asset src={v.imageUrl || v.mapImageUrl} fallback={sampleAssets[s]} alt="" />
              </div>
            )}
            {(v.primaryAction || v.action) && (
              <b className={styles.previewBtn}>{(v.primaryAction || v.action).label}</b>
            )}
            {v.secondaryAction?.label && (
              <span className={styles.previewOutline}>{v.secondaryAction.label}</span>
            )}
            {s === "hero" && (
              <div className={styles.previewPills}>
                {(v.benefits || []).map((b, i) => (
                  <span key={i}>{b.label}</span>
                ))}
              </div>
            )}
            {s === "download" && (
              <div className={styles.previewPills}>
                {(v.stores || []).map((b, i) => (
                  <span key={i}>{b.label}</span>
                ))}
              </div>
            )}
            {s === "package" && (
              <div className={styles.previewForm}>
                <strong>{v.formTitle}</strong>
                {["firstName", "lastName", "email", "details"].map((k) => (
                  <span key={k}>{v.fields?.[k]}</span>
                ))}
                <b className={styles.previewBtn}>{v.submitLabel}</b>
              </div>
            )}
            {isList && mode !== "text" && (
              <div className={styles.miniList}>
                {list.slice(0, 4).map((item, i) => (
                  <div key={i} className={styles.miniCard}>
                    {item.imageUrl && <Asset src={item.imageUrl} alt="" />}
                    {item.value && <b>{item.value}</b>}
                    <strong>{itemLabel(item, "card")}</strong>
                    <small>{item.description || item.answer || item.quote || ""}</small>
                  </div>
                ))}
                {list.length > 4 && <small>+ {list.length - 4} more</small>}
              </div>
            )}
          </>
        )}
      </div>
      <p>This is a compact preview of the edited content, not the exact website layout.</p>
    </aside>
  );
}
function SaveBar({ dirty, busy, disabled, onSave, onReset, label = "Publish changes" }) {
  return (
    <div className={styles.saveBar}>
      <div className={styles.saveState}>
        <span className={dirty ? styles.unsavedDot : styles.savedDot} />
        <span>{busy ? "Working…" : dirty ? "Unpublished changes" : "No unsaved changes"}</span>
      </div>
      <div className={styles.inline}>
        <Button disabled={!dirty || busy} onClick={onReset}>
          Discard changes
        </Button>
        <Button
          variant="primary"
          icon="Check"
          disabled={disabled || !dirty || busy}
          onClick={onSave}
        >
          {busy ? "Please wait…" : label}
        </Button>
      </div>
    </div>
  );
}
function cleanLines(value) {
  // Keep blank lines while typing; remove empty list entries only on publish.
  if (Array.isArray(value)) return value.map(cleanLines);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        ["tags", "highlights"].includes(k) && Array.isArray(v)
          ? v.map((s) => s.trim()).filter(Boolean)
          : cleanLines(v),
      ]),
    );
  return value;
}
function ContentEditor({ section, mode, guard, canEdit }) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["homepage-admin-content"],
    queryFn: api.content,
    ...queryDefaults,
  });
  const [draft, setDraft] = useState(() => clone(defaults[section.key]));
  const [snapshot, setSnapshot] = useState(null);
  const [revision, setRevision] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [error, setError] = useState("");
  const dirty = snapshot !== null && !same(draft, snapshot);
  const busy = saving || uploads > 0;
  useGuard(guard, dirty, busy);
  useEffect(() => {
    if (query.data && !dirty && !busy) {
      const content = query.data.content?.[section.key];
      if (content !== undefined) {
        setDraft(clone(content));
        setSnapshot(clone(content));
        setRevision(query.data.meta.revision);
      }
    }
  }, [query.data, section.key, dirty, busy]);
  const connected = revision !== null && !!query.data && !query.isError;
  const disabled = !canEdit || !connected || saving;
  const reset = () => {
    if (snapshot !== null) setDraft(clone(snapshot));
    setError("");
  };
  const save = async () => {
    if (disabled || busy || !dirty) return;
    setSaving(true);
    setError("");
    try {
      const result = await api.saveSection(section.key, {
        content: cleanLines(draft),
        expectedRevision: revision,
      });
      if (
        !result?.success ||
        result.data === undefined ||
        !Number.isSafeInteger(result.meta?.revision)
      )
        throw new Error("The server did not confirm the saved section.");
      qc.setQueryData(["homepage-admin-content"], (old) => ({
        content: { ...old.content, [section.key]: result.data },
        meta: result.meta,
      }));
      setDraft(clone(result.data));
      setSnapshot(clone(result.data));
      setRevision(result.meta.revision);
      refreshPublic(qc);
      toast.success(section.label + " published.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };
  const reload = () => {
    if (dirty && !window.confirm("Discard your draft and reload the latest saved content?")) return;
    reset();
    query.refetch();
  };
  return (
    <>
      {query.isLoading && snapshot === null && <Spinner>Loading saved content…</Spinner>}
      {query.isError && (
        <Notice
          tone="error"
          action={
            <Button onClick={reload} disabled={busy} icon="RefreshCw">
              Retry
            </Button>
          }
        >
          {errorText(query.error)}{" "}
          {snapshot === null
            ? "Showing bundled sample content for reference only. Publishing is disabled."
            : "Showing previously loaded content; publishing is disabled until reconnected."}
        </Notice>
      )}
      {!canEdit && <Notice>You have read-only access to homepage content.</Notice>}
      {error && (
        <Notice
          tone="error"
          action={
            <Button onClick={reload} disabled={busy} icon="RefreshCw">
              Reload
            </Button>
          }
        >
          {error}
        </Notice>
      )}
      {query.data?.meta?.source === "DEFAULT" && connected && (
        <Notice>
          Using the backend's default homepage content. Publishing a change saves it to the
          database.
        </Notice>
      )}
      <div className={styles.editorGrid}>
        <div className={styles.editorForms}>
          {mode === "fallback" && (
            <Notice>
              These cards are used when no eligible catalogue selections are returned, including
              during catalogue API failures. Selecting records overrides these cards. Keep fallback
              content accurate and approved.
            </Notice>
          )}
          {mode !== "fallback" &&
            section.groups.map((g) => (
              <div className={styles.formCard} key={g.title}>
                <h3>{g.title}</h3>
                <Fields
                  fields={g.fields}
                  value={draft}
                  onChange={setDraft}
                  disabled={disabled || uploads > 0}
                  fallback={sampleAssets[section.key]}
                  setUploading={setUploads}
                />
              </div>
            ))}
          {mode !== "text" &&
            (section.lists || []).map((l) => (
              <ListEditor
                key={l.path}
                config={l}
                section={section.key}
                value={getAt(draft, l.path)}
                disabled={disabled || uploads > 0}
                setUploading={setUploads}
                onChange={(next) => setDraft((old) => setAt(old, l.path, next))}
              />
            ))}
        </div>
        <MiniPreview
          section={section}
          value={draft}
          mode={mode}
          dirty={dirty}
          connected={connected}
        />
      </div>
      <SaveBar dirty={dirty} busy={busy} disabled={disabled} onSave={save} onReset={reset} />
    </>
  );
}
const RECORDS = {
  serviceIds: {
    url: "/service",
    params: {},
    valid: (r) => r.isActive !== false && r.isComplete !== false,
  },
  packageIds: {
    url: "/package",
    params: {},
    valid: (r) => r.isActive !== false && r.isComplete !== false,
  },
  items: { url: "/city/get-all-city", params: {}, valid: (r) => r.isActive !== false },
  faqIds: {
    url: "/faq/public",
    params: { faqType: "User" },
    valid: (r) => r.isActive !== false && (!r.faqType || r.faqType === "User"),
  },
  reviewIds: {
    url: "/review/get-all-reviews",
    params: {
      visibility: "PUBLISHED",
      moderationStatus: "CLEAN",
      isDeleted: false,
      direction: "CUSTOMER_TO_COORDINATOR",
    },
    valid: (r) =>
      r.visibility === "PUBLISHED" &&
      r.moderationStatus === "CLEAN" &&
      !r.isDeleted &&
      r.direction === "CUSTOMER_TO_COORDINATOR" &&
      !!r.review?.trim(),
  },
};
const recordId = (r) => String(r?._id?.$oid || r?._id || r?.id || "");
const recordName = (r) => r?.question || r?.name || r?.title || r?.review || "Unnamed record";
const recordDescription = (r) => r?.shortDescription || r?.description || r?.answer || "";
const recordImage = (r) => r?.thumbnailImage || r?.bannerImage || r?.image || "";
async function fetchRecords(key, signal) {
  const { url, params, valid } = RECORDS[key];
  const map = new Map();
  // The current catalog APIs cap limit at 100. Read every page, not one invalid
  // 500-record request, so search and selected titles work beyond the first page.
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page++) {
    const { data } = await axios.get(url, {
      params: { ...params, page, limit: 100 },
      signal,
      timeout: 15000,
    });
    const body = data?.data && !Array.isArray(data.data) ? data.data : data;
    const rows = Array.isArray(body) ? body : (body?.data ?? body?.items);
    if (!Array.isArray(rows)) throw new Error("The catalogue returned an unsupported listing.");
    totalPages = Number(body?.totalPages ?? body?.pagination?.totalPages ?? totalPages);
    if (!Number.isFinite(totalPages) || totalPages < 0)
      throw new Error("The catalogue returned invalid pagination.");
    for (const row of rows) if (recordId(row) && valid(row)) map.set(recordId(row), row);
  }
  return [...map.values()];
}
function selectionList(data, key) {
  if (!Array.isArray(data?.[key]))
    throw new Error("The backend did not return the expected selection list.");
  if (key === "items")
    return data[key].map((x) => ({
      cityId: String(x.cityId?._id || x.cityId),
      tags: [...(x.tags || [])],
      actionLabel: x.actionLabel || "",
      actionHref: x.actionHref || "",
    }));
  return data[key].map((x) => String(x?._id || x));
}
const selectionId = (key, item) => (key === "items" ? item.cityId : item);
const normalizeCityList = (list) =>
  list.map((x) => ({ ...x, tags: x.tags.map((s) => s.trim()).filter(Boolean) }));
function RecordPicker({ config, value, onChange, disabled }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(null);
  const query = useQuery({
    queryKey: ["homepage-editor-options", config.key],
    queryFn: ({ signal }) => fetchRecords(config.key, signal),
    staleTime: 60000,
    ...queryDefaults,
  });
  const records = useMemo(() => query.data || [], [query.data]);
  const byId = useMemo(() => new Map(records.map((r) => [recordId(r), r])), [records]);
  const selected = new Set(value.map((r) => selectionId(config.key, r)));
  const available = records.filter(
    (r) =>
      !selected.has(recordId(r)) &&
      [recordName(r), recordDescription(r)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(available.length / 8)),
    current = Math.min(page, pages);
  const move = (from, to) => {
    const next = [...value];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  };
  const add = (r) => {
    const id = recordId(r);
    if (value.length >= 20 || selected.has(id)) return;
    onChange([
      ...value,
      config.key === "items" ? { cityId: id, tags: [], actionLabel: "", actionHref: "" } : id,
    ]);
  };
  const editCity = (index, patch) =>
    onChange(value.map((x, i) => (i === index ? { ...x, ...patch } : x)));
  return (
    <div className={styles.selectionGrid}>
      <div className={styles.formCard}>
        <div className={styles.cardTitle}>
          <div>
            <h3>Displayed {config.plural}</h3>
            <p>Top to bottom is the order on your website.</p>
          </div>
          <span className={styles.count}>{value.length}/20</span>
        </div>
        {!value.length && (
          <Empty
            title={"No " + config.plural + " selected"}
            description="Add existing records from the catalogue. Your fallback cards will display until selections are published."
          />
        )}
        <div className={styles.cardList}>
          {value.map((item, i) => {
            const id = selectionId(config.key, item),
              record = byId.get(id),
              name = record
                ? recordName(record)
                : query.isLoading
                  ? "Loading record…"
                  : query.isError
                    ? "Saved selection " + (i + 1)
                    : "Unavailable " + config.singular + " " + (i + 1);
            return (
              <div className={styles.editItem} key={id}>
                <div className={styles.recordRow}>
                  <span className={styles.order}>{i + 1}</span>
                  {record && recordImage(record) && (
                    <Asset className={styles.recordThumb} src={recordImage(record)} alt="" />
                  )}
                  <div className={styles.recordInfo}>
                    <strong>{name}</strong>
                    {record?.rating && <small>★ {record.rating}/5</small>}
                    {record && !record.rating && <small>{recordDescription(record)}</small>}
                    {!record && !query.isLoading && !query.isError && (
                      <small className={styles.badText}>
                        Inactive, removed or no longer eligible.
                      </small>
                    )}
                  </div>
                  <div className={styles.itemActions}>
                    {config.key === "items" && (
                      <button
                        type="button"
                        title="City details"
                        aria-label={"Edit " + name + " tags and button"}
                        onClick={() => setExpanded(expanded === id ? null : id)}
                      >
                        <Icon name={expanded === id ? "ChevronUp" : "Settings2"} size={16} />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Move up"
                      aria-label={"Move " + name + " up"}
                      disabled={disabled || i === 0}
                      onClick={() => move(i, i - 1)}
                    >
                      <Icon name="ArrowUp" size={16} />
                    </button>
                    <button
                      type="button"
                      title="Move down"
                      aria-label={"Move " + name + " down"}
                      disabled={disabled || i === value.length - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      <Icon name="ArrowDown" size={16} />
                    </button>
                    <button
                      type="button"
                      className={styles.dangerIcon}
                      title="Remove from homepage"
                      aria-label={"Remove " + name}
                      disabled={disabled}
                      onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                    >
                      <Icon name="Trash2" size={16} />
                    </button>
                  </div>
                </div>
                {config.key === "items" && expanded === id && (
                  <div className={styles.itemBody}>
                    <label className={styles.field}>
                      <span>Ritual / ghat tags</span>
                      <textarea
                        rows={3}
                        value={item.tags.join("\n")}
                        disabled={disabled}
                        onChange={(e) => editCity(i, { tags: e.target.value.split("\n") })}
                      />
                      <small>One per line; maximum 10 tags (80 characters each).</small>
                    </label>
                    <label className={styles.field}>
                      <span>Badge or button text</span>
                      <input
                        maxLength={60}
                        value={item.actionLabel}
                        disabled={disabled}
                        onChange={(e) => editCity(i, { actionLabel: e.target.value })}
                        placeholder="e.g. Coming Soon"
                      />
                    </label>
                    <label className={styles.field}>
                      <span>Button destination (optional)</span>
                      <input
                        maxLength={300}
                        value={item.actionHref}
                        disabled={disabled}
                        list="homepage-destinations"
                        onChange={(e) => editCity(i, { actionHref: e.target.value })}
                        placeholder="#package"
                      />
                      <small>Homepage section or internal website path only.</small>
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className={styles.formCard}>
        <div className={styles.cardTitle}>
          <div>
            <h3>Available {config.plural}</h3>
            <p>
              {config.key === "reviewIds"
                ? "Only published, clean customer reviews. They display anonymously."
                : "Choose eligible records from your existing Garunx catalogue."}
            </p>
          </div>
        </div>
        <div className={styles.searchBox}>
          <Icon name="Search" />
          <input
            type="search"
            aria-label={"Search " + config.plural}
            placeholder={"Search " + config.plural + "…"}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {query.isLoading ? (
          <Spinner>Loading catalogue…</Spinner>
        ) : query.isError ? (
          <Notice tone="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
            {errorText(query.error)} Existing selections can still be removed or reordered.
          </Notice>
        ) : (
          <>
            <div className={styles.resultsLabel}>
              {available.length} available {config.plural}
            </div>
            {available.slice((current - 1) * 8, current * 8).map((r) => (
              <div key={recordId(r)} className={styles.optionRow}>
                {recordImage(r) ? (
                  <Asset className={styles.recordThumb} src={recordImage(r)} alt="" />
                ) : (
                  <span className={styles.recordSymbol}>
                    <Icon
                      name={
                        config.key === "reviewIds"
                          ? "Star"
                          : config.key === "faqIds"
                            ? "CircleHelp"
                            : config.key === "items"
                              ? "MapPin"
                              : "Package"
                      }
                      size={18}
                    />
                  </span>
                )}
                <div className={styles.recordInfo}>
                  <strong>{recordName(r)}</strong>
                  <small>{r.rating ? "★ " + r.rating + "/5" : recordDescription(r)}</small>
                </div>
                <Button
                  icon="Plus"
                  disabled={disabled || value.length >= 20}
                  onClick={() => add(r)}
                >
                  Add
                </Button>
              </div>
            ))}
            {!available.length && (
              <Empty
                title="No matches"
                description={
                  search
                    ? "Try a different search."
                    : "Eligible records will appear here when available."
                }
              />
            )}
            {pages > 1 && (
              <div className={styles.pagination}>
                <Button disabled={current === 1} onClick={() => setPage(current - 1)}>
                  Previous
                </Button>
                <span>
                  {current} / {pages}
                </span>
                <Button disabled={current === pages} onClick={() => setPage(current + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
const COLLECTION_KEYS = {
  featured: ["serviceIds", "packageIds"],
  cities: ["items"],
  social: ["reviewIds", "faqIds"],
};
function CuratedEditor({ section, guard, canEdit }) {
  const config = section.curated,
    qc = useQueryClient();
  const query = useQuery({
    queryKey: ["homepage-admin", config.collection],
    queryFn: async () => {
      const data = await api.selection(config.collection);
      return Object.fromEntries(
        COLLECTION_KEYS[config.collection].map((k) => [k, selectionList(data, k)]),
      );
    },
    ...queryDefaults,
  });
  const [draft, setDraft] = useState([]);
  const [baseline, setBaseline] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dirty = baseline !== null && !same(draft, baseline);
  useGuard(guard, dirty, saving);
  useEffect(() => {
    if (query.data && !dirty && !saving) {
      const val = query.data[config.key];
      setDraft(clone(val));
      setBaseline(clone(val));
    }
  }, [query.data, config.key, dirty, saving]);
  const disabled = !canEdit || query.isError || baseline === null || saving;
  const reset = () => {
    if (baseline !== null) setDraft(clone(baseline));
    setError("");
  };
  const save = async () => {
    if (disabled || !dirty) return;
    setSaving(true);
    setError("");
    try {
      // Featured services/packages and testimonials/FAQ share endpoints.
      // Re-read the counterpart before saving so this view doesn't wipe it.
      const latest = await api.selection(config.collection);
      const payload = Object.fromEntries(
        COLLECTION_KEYS[config.collection].map((k) => [k, selectionList(latest, k)]),
      );
      if (!same(payload[config.key], baseline))
        throw new Error(
          "The displayed selection changed on the server. Reload it before publishing.",
        );
      payload[config.key] = config.key === "items" ? normalizeCityList(draft) : draft;
      if (
        config.key === "items" &&
        payload.items.some(
          (c) =>
            c.tags.length > 10 ||
            c.tags.some((t) => t.length > 80) ||
            c.actionLabel.length > 60 ||
            c.actionHref.length > 300 ||
            (c.actionHref && !/^([#][a-zA-Z0-9_-]+|\/(?!\/)[^\s\\]*)$/.test(c.actionHref)),
        )
      )
        throw new Error(
          "Check city tags and button destinations. Use at most 10 tags and a valid internal link.",
        );
      const result = await api.saveSelection(config.collection, payload);
      if (!result?.success) throw new Error("The backend did not confirm your changes.");
      const saved = Object.fromEntries(
        COLLECTION_KEYS[config.collection].map((k) => [k, selectionList(result.data, k)]),
      );
      qc.setQueryData(["homepage-admin", config.collection], saved);
      setDraft(clone(saved[config.key]));
      setBaseline(clone(saved[config.key]));
      refreshPublic(qc);
      toast.success("Displayed " + config.plural + " published.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };
  const reload = () => {
    if (dirty && !window.confirm("Discard selection changes and reload?")) return;
    reset();
    query.refetch();
  };
  return (
    <>
      {query.isError && (
        <Notice
          tone="error"
          action={
            <Button onClick={reload} disabled={saving} icon="RefreshCw">
              Retry
            </Button>
          }
        >
          {errorText(query.error)} You cannot publish selections until this endpoint is available.
        </Notice>
      )}
      {error && (
        <Notice
          tone="error"
          action={
            <Button onClick={reload} disabled={saving}>
              Reload
            </Button>
          }
        >
          {error}
        </Notice>
      )}
      {!canEdit && <Notice>You have read-only access to homepage content.</Notice>}
      {baseline === null ? (
        query.isLoading ? (
          <Spinner>Loading displayed {config.plural}…</Spinner>
        ) : null
      ) : (
        <>
          <Notice>
            Selections use your existing catalogue. The homepage displays eligible selected records;
            if none are returned, the saved fallback cards are shown instead. Edit fallback cards
            separately.
          </Notice>
          <RecordPicker config={config} value={draft} onChange={setDraft} disabled={disabled} />
          <SaveBar
            dirty={dirty}
            busy={saving}
            disabled={disabled}
            onReset={reset}
            onSave={save}
            label={"Publish " + config.plural}
          />
        </>
      )}
    </>
  );
}

const STATUSES = ["PENDING", "ONGOING", "RESOLVED", "REJECTED"];
const statusLabel = (s) =>
  ({ PENDING: "Pending", ONGOING: "In progress", RESOLVED: "Resolved", REJECTED: "Rejected" })[s] ||
  "Pending";
function StatusBadge({ status }) {
  return (
    <span className={styles.statusBadge + " " + styles[status || "PENDING"]}>
      {statusLabel(status)}
    </span>
  );
}
const customerName = (r) =>
  r?.name ||
  [r?.firstName, r?.lastName].filter(Boolean).join(" ") ||
  r?.fullName ||
  "Unknown visitor";
function EnquiryDetail({ id, onClose, canEdit, guard }) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["homepage-enquiry", id],
    queryFn: () => api.enquiry(id),
    ...queryDefaults,
  });
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const record = query.data;
  const actual = record?.status || "PENDING";
  const dirty =
    !!draft && !!record && (draft.status !== actual || draft.note !== (record.statusNote || ""));
  useGuard(guard, dirty, saving);
  useEffect(() => {
    if (record && !dirty && !saving) setDraft({ status: actual, note: record.statusNote || "" });
  }, [record, actual, dirty, saving]);
  const close = useCallback(() => {
    if (saving) return;
    if (dirty && !window.confirm("Discard the enquiry changes?")) return;
    onClose();
  }, [saving, dirty, onClose]);
  useEffect(() => {
    const fn = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [close]);
  const update = async () => {
    if (!draft || !record || draft.status === actual || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await api.updateEnquiry(id, {
        status: draft.status,
        expectedStatus: actual,
        note: draft.note,
      });
      if (!result?.success || !result.data)
        throw new Error("The server did not confirm the status change.");
      qc.setQueryData(["homepage-enquiry", id], result.data);
      qc.invalidateQueries({ queryKey: ["homepage-enquiries"] });
      qc.invalidateQueries({ queryKey: ["dashboard", "actions"] });
      setDraft({ status: result.data.status, note: result.data.statusNote || "" });
      toast.success("Enquiry updated.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className={styles.detailOverlay} onClick={close}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Enquiry details"
        className={styles.drawer}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.drawerTop}>
          <div>
            <h2>Enquiry details</h2>
            <p>Homepage contact request</p>
          </div>
          <Button icon="X" onClick={close} disabled={saving}>
            Close
          </Button>
        </div>
        {query.isLoading ? (
          <Spinner />
        ) : query.isError ? (
          <Notice tone="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
            {errorText(query.error)}
          </Notice>
        ) : (
          record && (
            <>
              <div className={styles.contactPerson}>
                <span className={styles.avatar}>
                  {customerName(record).slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <h3>{customerName(record)}</h3>
                  <p>Received {fmtDate(record.createdAt)}</p>
                </div>
                <StatusBadge status={actual} />
              </div>
              <div className={styles.formCard}>
                <h3>Contact information</h3>
                <dl className={styles.contactData}>
                  <dt>Email</dt>
                  <dd>{record.email || "Not provided"}</dd>
                  <dt>Phone</dt>
                  <dd>{record.phone || "Not provided"}</dd>
                </dl>
                <h3>Message</h3>
                <p className={styles.message}>{record.details || record.message || "No message"}</p>
              </div>
              <div className={styles.formCard}>
                <h3>Follow-up</h3>
                <p>Last status update: {fmtDate(record.statusUpdatedAt)}</p>
                {canEdit && draft ? (
                  <>
                    <label className={styles.field}>
                      <span>Change status</span>
                      <select
                        disabled={saving}
                        value={draft.status}
                        onChange={(e) => setDraft({ ...draft, status: e.target.value })}
                      >
                        {STATUSES.map((s) => (
                          <option value={s} key={s}>
                            {statusLabel(s)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.field}>
                      <span>Internal note</span>
                      <textarea
                        rows={4}
                        maxLength={1000}
                        disabled={saving}
                        value={draft.note}
                        onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                      />
                      <small>
                        {draft.status === "REJECTED"
                          ? "A rejection reason is required."
                          : "Visible to admins only; saved with a status change."}
                      </small>
                    </label>
                    {error && <Notice tone="error">{error}</Notice>}
                    <Button
                      variant="primary"
                      disabled={
                        saving ||
                        draft.status === actual ||
                        (draft.status === "REJECTED" && !draft.note.trim())
                      }
                      onClick={update}
                      icon="Check"
                    >
                      {saving ? "Updating…" : "Update status"}
                    </Button>
                  </>
                ) : (
                  <p className={styles.message}>{record.statusNote || "No internal note."}</p>
                )}
              </div>
            </>
          )
        )}
      </section>
    </div>
  );
}
function Enquiries({ guard, canRead, canEdit }) {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [id, setId] = useState(null);
  useEffect(() => {
    const timeout = setTimeout(() => {
      setTerm(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timeout);
  }, [search]);
  const query = useQuery({
    queryKey: ["homepage-enquiries", page, status, term],
    queryFn: () =>
      api.enquiries({
        page,
        limit: 10,
        ...(status ? { status } : {}),
        ...(term ? { search: term } : {}),
      }),
    enabled: canRead,
    ...queryDefaults,
  });
  const rows = Array.isArray(query.data?.data) ? query.data.data : [];
  if (!canRead) return <Notice>You do not have permission to read homepage enquiries.</Notice>;
  return (
    <>
      <div className={styles.formCard}>
        <div className={styles.cardTitle}>
          <div>
            <h3>Contact requests</h3>
            <p>Messages submitted through the custom package enquiry form.</p>
          </div>
          <Button onClick={() => query.refetch()} icon="RefreshCw" disabled={query.isFetching}>
            Refresh
          </Button>
        </div>
        <div className={styles.filters}>
          <div className={styles.searchBox}>
            <Icon name="Search" />
            <input
              aria-label="Search enquiries"
              type="search"
              maxLength={100}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone or message…"
            />
          </div>
          <label className={styles.filterSelect}>
            <span>Status</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option value={s} key={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {query.isLoading ? (
          <Spinner>Loading enquiries…</Spinner>
        ) : query.isError ? (
          <Notice tone="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
            {errorText(query.error)}
          </Notice>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table data-admin-table>
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Message</th>
                    <th>Received</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r._id}>
                      <td>
                        <strong>{customerName(r)}</strong>
                        <small>{r.email || r.phone || "—"}</small>
                      </td>
                      <td>
                        <span className={styles.clamp}>{r.details || r.message || "—"}</span>
                      </td>
                      <td>{fmtDate(r.createdAt)}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td>
                        <Button onClick={() => setId(r._id)}>View</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!rows.length && (
              <Empty
                title="No enquiries found"
                description="Contact requests will appear here when visitors submit the homepage form."
              />
            )}
            <div className={styles.pagination}>
              <span>{query.data?.total ?? rows.length} enquiries</span>
              <div className={styles.inline}>
                <Button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <span>
                  Page {page} of {Math.max(1, query.data?.totalPages || 1)}
                </span>
                <Button
                  disabled={page >= Math.max(1, query.data?.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
      {id && (
        <EnquiryDetail
          key={id}
          id={id}
          onClose={() => setId(null)}
          canEdit={canEdit}
          guard={guard}
        />
      )}
    </>
  );
}

export default function HomepageAdmin() {
  const { canAccess } = usePermission();
  const canEdit = canAccess("branding.update");
  const canReadEnquiries = canAccess("user_query.read");
  const [active, setActive] = useState("hero");
  const [mode, setMode] = useState("all");
  const guard = useRef({ dirty: false, busy: false });
  const section = SECTIONS.find((s) => s.key === active);
  const switchTo = (key, nextMode) => {
    if (key === active && nextMode === mode) return;
    if (guard.current.busy) {
      toast.error("Please wait for the current operation to finish.");
      return;
    }
    if (
      guard.current.dirty &&
      !window.confirm("You have unpublished changes. Discard them and continue?")
    )
      return;
    setActive(key);
    setMode(nextMode);
    guard.current = { dirty: false, busy: false };
  };
  const selectSection = (key) =>
    switchTo(key, SECTIONS.find((s) => s.key === key)?.curated ? "records" : "all");
  const groups = [...new Set(SECTIONS.map((s) => s.group))];
  return (
    <div className={styles.root}>
      <datalist id="homepage-destinations">
        {DESTINATIONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </datalist>
      <header className={styles.pageHeading}>
        <div>
          <div className={styles.breadcrumb}>
            Website <Icon name="ChevronRight" size={14} /> Homepage
          </div>
          <h1>Homepage management</h1>
          <p>Manage the content visitors see on the Garunx website.</p>
        </div>
        <a href="/" target="_blank" rel="noopener noreferrer" className={styles.liveButton}>
          <Icon name="ExternalLink" size={16} /> View live homepage
        </a>
      </header>
      <div className={styles.workspace}>
        <label className={styles.mobileSections}>
          <span>Choose a homepage section</span>
          <select value={active} onChange={(e) => selectSection(e.target.value)}>
            {groups.map((group) => (
              <optgroup label={group} key={group}>
                {SECTIONS.filter((s) => s.group === group).map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            ))}
            {canReadEnquiries && <option value="enquiries">Enquiry inbox</option>}
          </select>
        </label>
        <nav className={styles.sidebar} aria-label="Homepage sections">
          <div className={styles.sidebarHead}>
            <Icon name="LayoutTemplate" size={18} /> <strong>Page sections</strong>
          </div>
          {groups.map((group) => (
            <div className={styles.navGroup} key={group}>
              <div className={styles.groupLabel}>{group}</div>
              {SECTIONS.filter((s) => s.group === group).map((s) => (
                <button
                  type="button"
                  key={s.key}
                  className={styles.navLink + " " + (s.key === active ? styles.active : "")}
                  aria-current={s.key === active ? "page" : undefined}
                  onClick={() => selectSection(s.key)}
                >
                  <Icon name={s.icon} size={17} />
                  <span>{s.label}</span>
                  {s.key === active && <Icon name="ChevronRight" size={15} />}
                </button>
              ))}
            </div>
          ))}
          {canReadEnquiries && (
            <div className={styles.navGroup}>
              <div className={styles.groupLabel}>Visitor enquiries</div>
              <button
                type="button"
                className={styles.navLink + " " + (active === "enquiries" ? styles.active : "")}
                aria-current={active === "enquiries" ? "page" : undefined}
                onClick={() => switchTo("enquiries", "all")}
              >
                <Icon name="Inbox" />
                <span>Enquiry inbox</span>
              </button>
            </div>
          )}
        </nav>
        <div className={styles.main}>
          <div className={styles.sectionHeader}>
            <div>
              <h2>{section?.label || "Enquiry inbox"}</h2>
              <p>{section?.description || "Read customer messages and manage follow-up."}</p>
            </div>
            {section && (
              <a
                className={styles.sectionLink}
                href={"/#" + section.anchor}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="ExternalLink" size={15} /> View section
              </a>
            )}
          </div>
          {section?.curated && (
            <div className={styles.modeTabs} aria-label="Section editor views">
              {[
                ["records", "Displayed " + section.curated.plural],
                ["text", "Heading & media"],
                ["fallback", "Fallback cards"],
              ].map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={mode === key}
                  className={mode === key ? styles.tabActive : ""}
                  onClick={() => switchTo(active, key)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {active === "enquiries" ? (
            <Enquiries
              key="enquiries"
              guard={guard}
              canRead={canReadEnquiries}
              canEdit={canAccess("user_query.status")}
            />
          ) : mode === "records" ? (
            <CuratedEditor key={active + mode} section={section} guard={guard} canEdit={canEdit} />
          ) : (
            <ContentEditor
              key={active + mode}
              section={section}
              mode={mode}
              guard={guard}
              canEdit={canEdit}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// Direct dashboard destination: enquiry-only staff do not gain branding access.
export function HomepageEnquiryInbox() {
  const { canAccess } = usePermission();
  const guard = useRef({ dirty: false, busy: false });
  return (
    <div className={styles.root}>
      <h1>Homepage enquiries</h1>
      <Enquiries
        guard={guard}
        canRead={canAccess("user_query.read")}
        canEdit={canAccess("user_query.status")}
      />
    </div>
  );
}

import React, { useState, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "../../../../hooks/usePermission";
import {
  fetchFamilyTreeMemberById,
  fetchTreeAdministration,
  mutateTreeMember,
  uploadFamilyMemberImage,
} from "../../../../services/familyTreeServices";
import s from "../../../Booking/bookingOperations.module.css";
import layout from "./treeAdministrationLayout.module.css";
import {
  memberDraft,
  memberPayload,
  casteOptions,
  gotraOptions,
  genderOptions,
  validateMemberImage,
} from "./memberForm.mjs";

const id = (v) => (typeof v === "string" ? v : v?._id || v?.id);
const name = (v) => v?.fullName || id(v) || "—";
const label = (v) => (v ? String(v).replaceAll("_", " ") : "—");
const date = (v) => (v ? new Date(v).toLocaleString("en-IN") : "—");
const msg = (e) => e?.response?.data?.message || e?.message || "Request failed.";
const actions = [
  "MEMBER_ADDED",
  "MEMBER_UPDATED",
  "MEMBER_DELETED",
  "MEMBER_RESTORED",
  "RELATIONSHIP_LINKED",
  "RELATIONSHIP_UNLINKED",
];

const links = ["FATHER", "MOTHER", "HUSBAND", "WIFE", "SON", "DAUGHTER", "BROTHER", "SISTER"];
const relations = [
  ...links,
  "GRANDFATHER",
  "GRANDMOTHER",
  "GRANDSON",
  "GRANDDAUGHTER",
  "UNCLE",
  "AUNT",
  "NEPHEW",
  "NIECE",
  "COUSIN",
  "FATHER_IN_LAW",
  "MOTHER_IN_LAW",
  "BROTHER_IN_LAW",
  "SISTER_IN_LAW",
  "SON_IN_LAW",
  "DAUGHTER_IN_LAW",
  "GUARDIAN",
  "OTHER",
];
const caps = {
  add: "create_any",
  edit: "update_any",
  delete: "delete_any",
  restore: "restore_any",
  link: "update_any",
  unlink: "update_any",
};
const show = (v) => (v == null ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));
const PageControls = ({ page, setPage, q }) => (
  <div className={s.actions}>
    <button
      className={s.btn}
      disabled={page === 1 || q.isFetching}
      onClick={() => setPage((p) => p - 1)}
    >
      Previous
    </button>
    <span>
      Page {page} of {Math.max(1, q.data?.pagination?.totalPages || 1)}
    </span>
    <button
      className={s.btn}
      disabled={q.isFetching || page >= (q.data?.pagination?.totalPages || 1)}
      onClick={() => setPage((p) => p + 1)}
    >
      Next
    </button>
    <button className={s.btn} disabled={q.isFetching} onClick={() => q.refetch()}>
      Refresh
    </button>
  </div>
);
export function TreeIntegrity({ tree, onViewMember }) {
  const report = tree?.integrity;
  return (
    <section className={`${s.card} ${layout.adminCard}`}>
      <h2>Integrity report</h2>
      {!report ? (
        <p>Integrity information is not available.</p>
      ) : (
        <>
          <p
            className={`${report.errorCount ? s.error : report.warningCount ? s.notice : s.success} ${layout.integrityStatus}`}
          >
            {report.isValid ? "Valid tree" : "Issues detected"} · {report.errorCount ?? 0} errors ·{" "}
            {report.warningCount ?? 0} warnings
          </p>
          <ul className={s.list}>
            {(report.issues || []).map((i, n) => (
              <li key={n}>
                <strong>
                  {label(i.severity)} · {label(i.code)}
                </strong>
                <div>{i.message}</div>
                <div className={s.actions}>
                  {[i.memberId, i.relatedMemberId].filter(Boolean).map((m, k) => (
                    <button key={k} className={s.btn} onClick={() => onViewMember(m)}>
                      View member {m}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {!report.issues?.length && (
            <p className={layout.integrityEmpty}>No detailed issues reported.</p>
          )}
        </>
      )}
    </section>
  );
}
export function TreeActivity({ owner, nodes }) {
  const [page, setPage] = useState(1),
    [action, setAction] = useState(""),
    [member, setMember] = useState("");
  const q = useQuery({
    queryKey: ["familyTreeActivity", owner, page, action, member],
    queryFn: () =>
      fetchTreeAdministration(owner, "activity", {
        page,
        limit: 17,
        action: action || undefined,
        familyMemberId: member || undefined,
      }),
    retry: false,
  });
  return (
    <section className={s.card}>
      <h2>Activity history</h2>
      <div className={s.grid}>
        <label className={s.field}>
          <span>Action</span>
          <select
            className={s.input}
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {label(a)}
              </option>
            ))}
          </select>
        </label>
        <label className={s.field}>
          <span>Member</span>
          <select
            className={s.input}
            value={member}
            onChange={(e) => {
              setMember(e.target.value);
              setAction("");
              setPage(1);
            }}
          >
            <option value="">All members</option>
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.data.fullName} ({label(n.data.relation)})
              </option>
            ))}
          </select>
        </label>
      </div>
      {q.isError ? (
        <p className={s.error} role="alert">
          {msg(q.error)}
        </p>
      ) : q.isLoading ? (
        <p>Loading activity…</p>
      ) : (
        <>
          <ul className={s.list} style={{ marginTop: 14 }}>
            {q.data?.activities.map((a) => (
              <li key={id(a)}>
                <strong>
                  {label(a.action)} · {name(a.familyMemberId)}
                </strong>
                <div>
                  {date(a.createdAt)} · {name(a.performedBy)} ({label(a.performedByRole)}) ·{" "}
                  {label(a.source)}
                </div>
                {a.bookingId && (
                  <div>Booking: {a.bookingId.bookingReference || id(a.bookingId)}</div>
                )}
                {a.reason && <div>Reason: {a.reason}</div>}
                {a.changes?.length > 0 && (
                  <details>
                    <summary>View changes</summary>
                    {a.changes.map((c, i) => (
                      <p key={i}>
                        {c.field}: {show(c.oldValue)} → {show(c.newValue)}
                      </p>
                    ))}
                  </details>
                )}
              </li>
            ))}
          </ul>
          {!q.data?.activities.length && <p className={s.empty}>No activity found.</p>}
        </>
      )}
      <PageControls {...{ page, setPage, q }} />
    </section>
  );
}
export default function TreeAdministration({ owner, tree, mode, refreshTree, treeFetching }) {
  const { canAccess } = usePermission(),
    client = useQueryClient(),
    lock = useRef(false);
  const nodes = (tree?.nodes || []).filter(
    (n) => !n.hidden && !n.data?.hidden && /^[a-f\d]{24}$/i.test(n.id),
  );
  const [page, setPage] = useState(1),
    [member, setMember] = useState(""),
    [operation, setOperation] = useState(""),
    [form, setForm] = useState({}),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [imageBroken, setImageBroken] = useState(false);
  useEffect(() => {
    const url = imageFile ? URL.createObjectURL(imageFile) : "";
    setImagePreview(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [imageFile]);
  useEffect(() => {
    setImageBroken(false);
  }, [imagePreview, form.profileImage]);
  const deleted = mode === "deleted";
  const q = useQuery({
    queryKey: ["familyTreeDeleted", owner, page],
    queryFn: () => fetchTreeAdministration(owner, "deleted", { page, limit: 17 }),
    enabled: deleted,
    retry: false,
  });
  const detail = useQuery({
    queryKey: ["familyTreeMemberDetail", owner, member],
    queryFn: () => fetchFamilyTreeMemberById(owner, member),
    enabled: !deleted && !!member,
    retry: false,
  });
  const selected = deleted
    ? q.data?.familyMembers.find((m) => id(m) === member)
    : detail.data?.familyMember;
  const allowed = (op) => canAccess(`family_tree.${caps[op]}`);
  const start = (op, m = selected) => {
    setOperation(op);
    setImageFile(null);
    setConfirm(false);
    setError("");
    setSuccess("");
    setForm(
      op === "edit"
        ? memberDraft(m)
        : op === "add"
          ? memberDraft()
          : { reason: "", relatedToMemberId: "", relationshipToMember: "" },
    );
  };
  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setConfirm(false);
  };
  const safe =
    operation &&
    allowed(operation) &&
    (operation === "add" || selected) &&
    (operation !== "restore" || selected?.permissions?.canRestore === true) &&
    (operation !== "delete" || selected?.relation !== "SELF");
  const submit = async (e) => {
    e.preventDefault();
    if (
      lock.current ||
      busy ||
      treeFetching ||
      q.isFetching ||
      detail.isFetching ||
      q.isError ||
      detail.isError ||
      !safe ||
      !confirm
    )
      return;
    let body = { ...form };
    if (["add", "edit"].includes(operation)) {
      try {
        body = memberPayload(operation, form, selected, Boolean(imageFile));
      } catch (e) {
        setError(e.message);
        return;
      }
    }
    if (["delete", "restore"].includes(operation)) body = { reason: form.reason.trim() };
    if (["link", "unlink"].includes(operation))
      body = {
        relatedToMemberId: form.relatedToMemberId,
        relationshipToMember: form.relationshipToMember,
      };
    lock.current = true;
    setBusy(true);
    setError("");
    setSuccess("");
    let mutationStarted = false;
    try {
      if (["add", "edit"].includes(operation) && imageFile) {
        const url = await uploadFamilyMemberImage(imageFile);
        body.profileImage = url;
        // Keep the successful upload for retry if the member request itself fails.
        setForm((f) => ({ ...f, profileImage: url }));
        setImageFile(null);
      }
      mutationStarted = true;
      await mutateTreeMember(owner, member, operation, body);
      setOperation("");
      setMember("");
      setSuccess("Change saved.");
      await Promise.allSettled([
        refreshTree(),
        ...[
          "familyTreeDetail",
          "familyTreeMembers",
          "familyTreeMemberDetail",
          "familyTreeDeleted",
          "familyTreeActivity",
          "allFamilyTrees",
          "familyTreeLinkedUsers",
          "familyResearchRequests",
          "familyResearchRequest",
        ].map((k) => client.invalidateQueries({ queryKey: [k] })),
      ]);
    } catch (e) {
      setError(msg(e));
      if (operation === "add" && mutationStarted && !e?.response) {
        setOperation("");
        setError(
          "Member creation could not be confirmed. Refresh and verify the tree before adding again.",
        );
        await refreshTree();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const selectMember = (v) => {
    setMember(v);
    setImageFile(null);
    setOperation("");
    setForm({});
    setError("");
    setConfirm(false);
  };
  return (
    <section className={`${s.card} ${layout.adminCard}`}>
      <h2>{deleted ? "Deleted members" : "Manage family members"}</h2>
      {success && (
        <p role="status" className={s.success}>
          {success}
        </p>
      )}
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      {deleted ? (
        <>
          {q.isError ? (
            <p className={s.error}>{msg(q.error)}</p>
          ) : q.isLoading ? (
            <p>Loading deleted members…</p>
          ) : (
            <div className={s.tableWrap}>
              <table data-admin-table className={s.table}>
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Relation</th>
                    <th>Deleted on</th>
                    <th>Reason</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data?.familyMembers.map((m) => (
                    <tr key={id(m)}>
                      <td>{m.fullName}</td>
                      <td>{label(m.relation)}</td>
                      <td>{date(m.deletedAt)}</td>
                      <td>{m.deletionReason || m.deletedReason || "—"}</td>
                      <td>
                        {allowed("restore") && m.permissions?.canRestore === true ? (
                          <button
                            className={s.btn}
                            disabled={busy || q.isFetching}
                            onClick={() => {
                              selectMember(id(m));
                              start("restore", m);
                            }}
                          >
                            Restore
                          </button>
                        ) : (
                          "Read only"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!q.data?.familyMembers.length && <p className={s.empty}>No deleted members.</p>}
            </div>
          )}
          <PageControls
            page={page}
            setPage={(v) => {
              selectMember("");
              setPage(v);
            }}
            q={q}
          />
        </>
      ) : (
        <>
          <div className={`${s.actions} ${layout.memberToolbar}`}>
            <label className={`${s.field} ${layout.memberSelector}`}>
              <span>Select existing member</span>
              <select
                aria-label="Select existing member"
                className={s.input}
                value={member}
                disabled={busy}
                onChange={(e) => selectMember(e.target.value)}
              >
                <option value="">Choose member</option>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.data.fullName} ({label(n.data.relation)})
                  </option>
                ))}
              </select>
            </label>
            {allowed("add") && (
              <button
                className={s.primary}
                disabled={busy || treeFetching}
                onClick={() => {
                  selectMember("");
                  start("add");
                }}
              >
                Add member
              </button>
            )}
          </div>
          {detail.isError && member && (
            <p className={s.error}>
              {msg(detail.error)}{" "}
              <button className={s.btn} onClick={() => detail.refetch()}>
                Retry
              </button>
            </p>
          )}
          {selected && (
            <>
              <p className={layout.memberDetails}>
                {selected.fullName} · {label(selected.relation)} · {label(selected.lifeStatus)}
              </p>
              <div className={`${s.actions} ${layout.memberActions}`}>
                {["edit", "link", "unlink", "delete"]
                  .filter((op) => allowed(op) && (op !== "delete" || selected.relation !== "SELF"))
                  .map((op) => (
                    <button
                      key={op}
                      className={op === "delete" ? s.danger : s.btn}
                      disabled={busy || detail.isFetching || treeFetching}
                      onClick={() => start(op)}
                    >
                      {
                        {
                          edit: "Edit profile",
                          link: "Link relationship",
                          unlink: "Unlink relationship",
                          delete: "Delete member",
                        }[op]
                      }
                    </button>
                  ))}
              </div>
            </>
          )}
        </>
      )}
      {safe && (
        <form className={s.form} style={{ marginTop: 18 }} onSubmit={submit}>
          <h3>
            {label(operation)} {operation === "add" ? "member" : selected?.fullName}
          </h3>
          {["add", "edit"].includes(operation) && (
            <>
              <fieldset className={layout.fieldset}>
                <legend>Personal information</legend>
                <div className={s.grid}>
                  <label className={s.field}>
                    <span>Full name</span>
                    <input
                      className={s.input}
                      required
                      minLength={2}
                      maxLength={120}
                      value={form.fullName}
                      disabled={busy}
                      onChange={(e) => set("fullName", e.target.value)}
                    />
                  </label>
                  <label className={s.field}>
                    <span>Relation to tree owner</span>
                    <select
                      className={s.input}
                      required
                      disabled={busy || operation === "edit"}
                      value={form.relation}
                      onChange={(e) => set("relation", e.target.value)}
                    >
                      <option value="">Choose</option>
                      {[
                        ...(operation === "edit" && form.relation === "SELF" ? ["SELF"] : []),
                        ...relations,
                      ].map((r) => (
                        <option key={r} value={r}>
                          {label(r)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {[
                    ["gender", "Gender", genderOptions],
                    ["lifeStatus", "Life status", ["ALIVE", "DECEASED"]],
                    ["caste", "Caste", casteOptions],
                    ["gotra", "Gotra", gotraOptions],
                  ].map(([k, title, options]) => (
                    <label key={k} className={s.field}>
                      <span>{title}</span>
                      <select
                        className={s.input}
                        value={form[k]}
                        disabled={busy}
                        required={
                          k === "lifeStatus" ||
                          (k === "gender" && operation === "edit" && !!selected?.gender)
                        }
                        onChange={(e) => {
                          set(k, e.target.value);
                          if (k === "lifeStatus" && e.target.value === "ALIVE")
                            set("dateOfDeath", "");
                        }}
                      >
                        {k !== "lifeStatus" && <option value="">Not specified</option>}
                        {options.map((v) => (
                          <option key={v} value={v}>
                            {label(v)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <label className={s.field}>
                    <span>Date of birth</span>
                    <input
                      className={s.input}
                      type="date"
                      value={form.dob}
                      disabled={busy}
                      onChange={(e) => set("dob", e.target.value)}
                    />
                  </label>
                  <label className={s.field}>
                    <span>Date of death</span>
                    <input
                      className={s.input}
                      type="date"
                      value={form.dateOfDeath}
                      disabled={busy || form.lifeStatus === "ALIVE"}
                      required={form.lifeStatus === "DECEASED"}
                      onChange={(e) => set("dateOfDeath", e.target.value)}
                    />
                  </label>
                </div>
                {operation === "edit" && (
                  <p className={s.sub}>
                    Use Link or Unlink relationship to change the tree structure.
                  </p>
                )}
              </fieldset>
              <fieldset className={layout.fieldset}>
                <legend>Ancestral and ritual information</legend>
                <div className={s.grid}>
                  {[
                    ["nativeVillage", "Native village"],
                    ["district", "District"],
                    ["state", "State"],
                    ["designatedPandit", "Designated pandit"],
                  ].map(([k, title]) => (
                    <label className={s.field} key={k}>
                      <span>{title}</span>
                      <input
                        className={s.input}
                        maxLength={120}
                        value={form[k]}
                        disabled={busy}
                        onChange={(e) => set(k, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className={layout.fieldset}>
                <legend>Additional details</legend>
                <div className={s.grid}>
                  <label className={s.field}>
                    <span>Visitors (one name per line)</span>
                    <textarea
                      className={s.input}
                      rows={4}
                      value={form.visitors}
                      disabled={busy}
                      onChange={(e) => set("visitors", e.target.value)}
                    />
                  </label>
                  <label className={s.field}>
                    <span>Notes</span>
                    <textarea
                      aria-label="Notes"
                      className={s.input}
                      rows={4}
                      maxLength={1000}
                      value={form.notes}
                      disabled={busy}
                      onChange={(e) => set("notes", e.target.value)}
                    />
                  </label>
                </div>
                <div className={s.field}>
                  <span>Profile image</span>
                  <div className={layout.profileUpload}>
                    <div className={layout.profilePreview}>
                      {(imagePreview || form.profileImage) && !imageBroken ? (
                        <img
                          src={imagePreview || form.profileImage}
                          alt="Member profile preview"
                          onError={() => setImageBroken(true)}
                        />
                      ) : (
                        <span>{imageBroken ? "Image unavailable" : "No photo"}</span>
                      )}
                    </div>
                    <div className={layout.profileControls}>
                      <label className={s.field}>
                        <span>
                          {imageFile || form.profileImage ? "Replace image" : "Upload image"}
                        </span>
                        <input
                          aria-label="Upload profile image"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className={s.input}
                          disabled={busy}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            try {
                              validateMemberImage(file);
                              setImageFile(file);
                              setConfirm(false);
                              setError("");
                            } catch (err) {
                              setError(err.message);
                              setConfirm(false);
                            }
                          }}
                        />
                      </label>
                      <p className={s.sub}>
                        {imageFile
                          ? imageFile.name + " (will upload on save)"
                          : "JPEG, PNG or WebP · maximum 5 MB"}
                      </p>
                      {(imageFile || form.profileImage) && (
                        <button
                          type="button"
                          className={s.btn}
                          disabled={busy}
                          onClick={() => {
                            setImageFile(null);
                            set("profileImage", "");
                            setError("");
                          }}
                        >
                          Remove image
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </fieldset>
            </>
          )}
          {["add", "link", "unlink"].includes(operation) && (
            <>
              <p className={s.sub}>
                {operation === "add"
                  ? "Optional explicit link: the new member is the selected relationship to the related member."
                  : "The selected member is the chosen relationship to the other member (e.g. selected is FATHER of other)."}{" "}
                The backend validates conflicts and cycles.
              </p>
              <div className={s.grid}>
                <label className={s.field}>
                  <span>Related member</span>
                  <select
                    className={s.input}
                    required={operation !== "add"}
                    value={form.relatedToMemberId}
                    disabled={busy}
                    onChange={(e) => set("relatedToMemberId", e.target.value)}
                  >
                    <option value="">Choose</option>
                    {nodes
                      .filter((n) => n.id !== member)
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.data.fullName}
                        </option>
                      ))}
                  </select>
                </label>
                <label className={s.field}>
                  <span>Relationship</span>
                  <select
                    className={s.input}
                    required={operation !== "add"}
                    value={form.relationshipToMember}
                    disabled={busy}
                    onChange={(e) => set("relationshipToMember", e.target.value)}
                  >
                    <option value="">Choose</option>
                    {links.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
          {["delete", "restore"].includes(operation) && (
            <>
              <p className={s.notice}>
                {operation === "delete"
                  ? "Soft deletion may preserve a hidden structural connector. The backend rejects protected members."
                  : "Restoration is subject to the backend’s relationship and access constraints."}
              </p>
              <label className={s.field}>
                <span>Reason</span>
                <textarea
                  className={s.input}
                  value={form.reason}
                  minLength={3}
                  maxLength={500}
                  required
                  disabled={busy}
                  onChange={(e) => set("reason", e.target.value)}
                />
              </label>
            </>
          )}
          <label className={s.check}>
            <input
              type="checkbox"
              checked={confirm}
              disabled={busy}
              onChange={(e) => setConfirm(e.target.checked)}
            />{" "}
            Confirm this change to the family tree.
          </label>
          <div className={s.actions}>
            <button
              className={operation === "delete" ? s.danger : s.primary}
              disabled={!confirm || busy || treeFetching || q.isFetching || detail.isFetching}
            >
              {busy ? "Saving…" : "Confirm change"}
            </button>
            <button
              type="button"
              className={s.btn}
              disabled={busy}
              onClick={() => {
                setOperation("");
                setImageFile(null);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

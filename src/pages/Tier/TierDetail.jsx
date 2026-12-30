import PermissionGuard from "../../components/RBAC/PermissionGuard";
import React, { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Check, X } from "lucide-react";
import { fetchTierById, updateTier } from "../../services/tierServices";
import { toast } from "react-hot-toast";
import styles from "./tierDetail.module.css";

export default function TierDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const valid = /^[a-f0-9]{24}$/i.test(id || "");
  const [editing, setEditing] = useState(null);
  const [value, setValue] = useState("");
  const lock = useRef(false);
  const key = ["tier-detail", id];
  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchTierById(id),
    enabled: valid,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (payload) => updateTier(id, payload),
    onSuccess: async (result) => {
      if (result?.data) client.setQueryData(key, result.data);
      setEditing(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: ["tiers"] }),
      ]);
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  const save = (field) => {
    if (lock.current || mutation.isPending) return;
    const next = value.trim();
    if (!next) {
      toast.error("Value cannot be empty");
      return;
    }
    if (next === query.data?.[field]) {
      setEditing(null);
      return;
    }
    lock.current = true;
    mutation.mutate({ [field]: next });
  };
  const tier = query.data;
  return (
    <main className={styles.container}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.back}
          onClick={() => navigate("/tiers")}
          disabled={mutation.isPending}
        >
          <ArrowLeft size={16} /> Back
        </button>
        <h1>Tier Detail</h1>
      </header>
      <div className={styles.tabs}>
        <span>Details</span>
      </div>
      {!valid ? (
        <p role="alert">Invalid tier ID.</p>
      ) : query.isLoading ? (
        <p role="status">Loading tier details...</p>
      ) : query.isError || !tier ? (
        <div role="alert" className={styles.error}>
          Unable to load tier details.{" "}
          {query.error?.response?.data?.message || query.error?.message}
          <button type="button" onClick={() => query.refetch()}>
            Retry
          </button>
        </div>
      ) : (
        <section className={styles.grid} aria-label="Tier information">
          {[
            { key: "name", label: "Tier Name" },
            { key: "tierReference", label: "Tier Reference" },
          ].map((field) => (
            <div className={styles.field} key={field.key}>
              <label htmlFor={`tier-${field.key}`}>{field.label}</label>
              {editing === field.key ? (
                <form
                  className={styles.controls}
                  onSubmit={(event) => {
                    event.preventDefault();
                    save(field.key);
                  }}
                >
                  <input
                    id={`tier-${field.key}`}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    autoFocus
                    disabled={mutation.isPending}
                    onKeyDown={(event) => {
                      if (event.key === "Escape" && !mutation.isPending) setEditing(null);
                    }}
                  />
                  <button
                    type="submit"
                    className={styles.save}
                    aria-label={`Save ${field.label}`}
                    disabled={mutation.isPending}
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    className={styles.cancel}
                    aria-label={`Cancel ${field.label}`}
                    disabled={mutation.isPending}
                    onClick={() => setEditing(null)}
                  >
                    <X size={16} />
                  </button>
                </form>
              ) : (
                <div className={styles.value}>
                  <span>{tier[field.key] || "—"}</span>
                  <PermissionGuard capability="tier.update">
                    <button
                      type="button"
                      aria-label={`Edit ${field.label}`}
                      disabled={mutation.isPending || editing !== null}
                      onClick={() => {
                        setValue(tier[field.key] || "");
                        setEditing(field.key);
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                  </PermissionGuard>
                </div>
              )}
            </div>
          ))}
          <div className={styles.field}>
            <span className={styles.label}>Status</span>
            <div className={styles.value}>
              <span>{tier.isActive ? "Active" : "Inactive"}</span>
            </div>
          </div>
          <div className={styles.field}>
            <span className={styles.label}>Created On</span>
            <div className={styles.value}>
              <span>
                {tier.createdAt
                  ? new Date(tier.createdAt).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "—"}
              </span>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
